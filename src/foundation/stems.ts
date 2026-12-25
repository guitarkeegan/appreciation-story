/**
 * Stem sets: a multitrack recording the app plays itself. A set is a folder
 * of audio files, one for each track, and a description file. This file loads
 * a set and plays its tracks in step, each at its own level.
 *
 * Plain TypeScript, outside Solid: the screen calls it from its handlers.
 */
import { dbToGain, evenGain, overlapOf } from "./mix-math";
import type { SoundSource } from "./sound-source";

export interface StemTrack {
  id: string;
  name: string;
  /** The audio file, beside the description file. */
  file: string;
  /** "extra" is a part for overdubbing: it is not in the mix until a lesson adds it. */
  role: "main" | "extra";
}

/** A set's description file. */
export interface StemSet {
  title: string;
  /** Who made the recording and what was done to it. Empty for a set that needs no credit. */
  credit: string;
  /** The name of the licence the recording is shared under. */
  licence: string;
  /** Where the licence can be read. */
  licenceUrl?: string;
  /** The length that loops. Audio files may run a little longer. */
  seconds: number;
  /** When each bar starts, in seconds. Bar times, not one tempo, so a recording made without a click still works. */
  barStarts: number[];
  tracks: StemTrack[];
}

/** What a screen shows beside a recording it plays. */
export interface StemCredit {
  text: string;
  licence: string;
  licenceUrl?: string;
}

/** A set's credit, or nothing for a set that has none. */
export function creditOf(set: StemSet): StemCredit | undefined {
  const text = typeof set.credit === "string" ? set.credit.trim() : "";
  if (!text) return undefined;
  const licenceUrl =
    typeof set.licenceUrl === "string" && /^https?:\/\//i.test(set.licenceUrl) ? set.licenceUrl : undefined;
  return { text, licence: typeof set.licence === "string" ? set.licence.trim() : "", licenceUrl };
}

export interface LoadedStems {
  set: StemSet;
  /** The tracks that were asked for, in the order asked. */
  tracks: StemTrack[];
  buffers: AudioBuffer[];
}

/** The full address of a set's description: a path on this site, or an address elsewhere. */
export function stemSetUrl(address: string, siteBase: string, pageUrl: string): string {
  return new URL(/^https?:/i.test(address) ? address : `${siteBase}${address}`, pageUrl).href;
}

function isStemSet(value: unknown): value is StemSet {
  if (typeof value !== "object" || value === null) return false;
  const set = value as Partial<StemSet>;
  return (
    typeof set.seconds === "number" &&
    set.seconds > 0 &&
    Array.isArray(set.tracks) &&
    set.tracks.every((track) => typeof track?.id === "string" && typeof track.file === "string")
  );
}

/**
 * Sound can be decoded before the first tap, which the playing sound system
 * cannot be started before. One second of one channel is the smallest such
 * decoder a browser allows.
 */
function decoder(): BaseAudioContext {
  return new OfflineAudioContext(1, 44100, 44100);
}

/** Loads a set's description and the audio of the tracks asked for. Rejects if any part cannot be had. */
export async function loadStems(setUrl: string, trackIds: readonly string[]): Promise<LoadedStems> {
  const response = await fetch(setUrl);
  if (!response.ok) throw new Error(`stem set: ${response.status}`);
  const set: unknown = await response.json();
  if (!isStemSet(set)) throw new Error("stem set: not a description");
  const tracks = trackIds.map((id) => {
    const track = set.tracks.find((candidate) => candidate.id === id);
    if (!track) throw new Error(`stem set: no track "${id}"`);
    return track;
  });
  const decode = decoder();
  const buffers = await Promise.all(
    tracks.map(async (track) => {
      const file = await fetch(new URL(track.file, setUrl));
      if (!file.ok) throw new Error(`stem track: ${file.status}`);
      return decode.decodeAudioData(await file.arrayBuffer());
    }),
  );
  return { set, tracks, buffers };
}

export interface MixerOptions {
  /** The names of the mixes. Each has its own level for every track, and one is heard at a time. */
  mixes: readonly string[];
  /**
   * The loudness every mix is brought to, as a share of full scale. Two mixes
   * then differ in balance and not in volume. Left out, a mix is as loud as
   * its levels make it.
   */
  evenLoudness?: number;
}

/** Tracks playing in step, round and round, with a level for each track in each mix. */
export interface StemMixer extends SoundSource {
  /** Sets one mix's level for each track, in decibels. */
  setLevels(mix: string, levelsDb: readonly number[]): void;
  /** Switches the mix that is heard. */
  hear(mix: string): void;
  playing(): boolean;
  destroy(): void;
}

/** Seconds a level or a switch of mix takes, so neither clicks. */
const GLIDE_SEC = 0.02;
/** Sources are started this far ahead, so every track starts on the same sample. */
const START_AHEAD_SEC = 0.05;

export function createStemMixer(context: AudioContext, stems: LoadedStems, options: MixerOptions): StemMixer {
  const { buffers } = stems;
  const length = Math.min(stems.set.seconds, ...buffers.map((buffer) => buffer.duration));
  const overlap = options.evenLoudness ? overlapOf(buffers.map((buffer) => buffer.getChannelData(0))) : undefined;

  // A limiter in case a mix is pushed past full scale. It acts on peaks only.
  const limiter = context.createDynamicsCompressor();
  limiter.threshold.value = -3;
  limiter.knee.value = 0;
  limiter.ratio.value = 20;
  limiter.attack.value = 0.002;
  limiter.release.value = 0.1;
  limiter.connect(context.destination);

  // Each track feeds one fader for each mix. A mix's faders feed its bus.
  const splits = buffers.map(() => context.createGain());
  const buses = new Map<string, GainNode>();
  const faders = new Map<string, GainNode[]>();
  const evens = new Map<string, number>();
  for (const mix of options.mixes) {
    const bus = context.createGain();
    bus.gain.value = 0;
    bus.connect(limiter);
    buses.set(mix, bus);
    faders.set(
      mix,
      splits.map((split) => {
        const fader = context.createGain();
        split.connect(fader).connect(bus);
        return fader;
      }),
    );
    evens.set(mix, 1);
  }

  let heard = options.mixes[0] ?? "";
  let sources: AudioBufferSourceNode[] = [];
  /** Where playback stands while paused, in seconds. */
  let position = 0;
  /** The clock time at which position 0 was, or would have been, playing. */
  let zeroAt = 0;

  const glide = (param: AudioParam, value: number) => {
    param.cancelScheduledValues(context.currentTime);
    param.setTargetAtTime(value, context.currentTime, GLIDE_SEC);
  };

  const setBuses = () => {
    for (const [mix, bus] of buses) glide(bus.gain, mix === heard ? (evens.get(mix) ?? 1) : 0);
  };

  const wrap = (seconds: number) => ((seconds % length) + length) % length;

  const stop = () => {
    for (const source of sources) {
      source.stop();
      source.disconnect();
    }
    sources = [];
  };

  const start = () => {
    const at = context.currentTime + START_AHEAD_SEC;
    sources = buffers.map((buffer, index) => {
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.loopStart = 0;
      source.loopEnd = length;
      source.connect(splits[index]!);
      source.start(at, position);
      return source;
    });
    zeroAt = at - position;
  };

  return {
    play() {
      if (sources.length > 0) return;
      if (context.state !== "running") void context.resume();
      start();
    },
    pause() {
      if (sources.length === 0) return;
      position = wrap(context.currentTime - zeroAt);
      stop();
    },
    seek(seconds) {
      const wasPlaying = sources.length > 0;
      stop();
      position = wrap(seconds);
      if (wasPlaying) start();
    },
    time() {
      return sources.length > 0 ? wrap(Math.max(0, context.currentTime - zeroAt)) : position;
    },
    duration() {
      return length;
    },
    playing() {
      return sources.length > 0;
    },
    setLevels(mix, levelsDb) {
      const gains = levelsDb.map(dbToGain);
      faders.get(mix)?.forEach((fader, index) => glide(fader.gain, gains[index] ?? 0));
      if (overlap && options.evenLoudness) evens.set(mix, evenGain(gains, overlap, options.evenLoudness));
      setBuses();
    },
    hear(mix) {
      heard = mix;
      setBuses();
    },
    destroy() {
      stop();
      limiter.disconnect();
    },
  };
}
