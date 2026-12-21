/**
 * A four-track tape machine: tracks that play in step, each with a fader,
 * which can be bounced onto one track. A bounce is heard: the copy is a
 * little duller and hisses, and from then on its tracks move together under
 * one fader. New parts play beside it, each with a fader of its own.
 *
 * Plain TypeScript, outside Solid: the screen calls it from its handlers.
 */
import { dbToGain, evenGain, overlapOf } from "./mix-math";
import type { SoundSource } from "./sound-source";

export interface FourTrackOptions {
  /** The tracks the tape is full of. */
  mains: AudioBuffer[];
  /** The new parts that can be added after a bounce. */
  extras: AudioBuffer[];
  /** The length that loops. */
  seconds: number;
  /** How loud the tape plays with every fader at 0 dB, as a share of full scale. */
  loudness: number;
  /** How loud the hiss of a bounce is, in decibels, before the machine's own level and the track 1 fader. */
  hissDb: number;
  /** The pitch above which a bounce dulls the sound. */
  dullHz: number;
}

export interface FourTrackMix {
  /** The level of each main track, in decibels. -Infinity is silent. */
  levels: readonly number[];
  /** The main tracks are mixed onto one. */
  bounced: boolean;
  /** The one fader of the bounced mix. */
  trackOne: number;
  /** The level of each new part. */
  extras: readonly number[];
}

export interface FourTrack extends SoundSource {
  setMix(mix: FourTrackMix): void;
  playing(): boolean;
  destroy(): void;
}

/** Seconds a level takes to change, so it does not click. */
const GLIDE_SEC = 0.02;
/** Sources are started this far ahead, so every track starts on the same sample. */
const START_AHEAD_SEC = 0.05;
/** Above any pitch that can be heard: the filter of a tape that has not been bounced. */
const OPEN_HZ = 20000;

export function createFourTrack(context: AudioContext, options: FourTrackOptions): FourTrack {
  const buffers = [...options.mains, ...options.extras];
  const length = Math.min(options.seconds, ...buffers.map((buffer) => buffer.duration));

  // A limiter in case a mix is pushed past full scale. It acts on peaks only.
  const limiter = context.createDynamicsCompressor();
  limiter.threshold.value = -3;
  limiter.knee.value = 0;
  limiter.ratio.value = 20;
  limiter.attack.value = 0.002;
  limiter.release.value = 0.1;
  limiter.connect(context.destination);

  // One level for the whole machine, set once from the main tracks as recorded.
  const overlap = overlapOf(options.mains.map((buffer) => buffer.getChannelData(0)));
  const master = context.createGain();
  master.gain.value = evenGain(
    options.mains.map(() => 1),
    overlap,
    options.loudness,
  );
  master.connect(limiter);

  // The main tracks meet at track 1. Its filter and its one fader do nothing until the tape is bounced.
  const dull = context.createBiquadFilter();
  dull.type = "lowpass";
  dull.frequency.value = OPEN_HZ;
  const trackOne = context.createGain();
  dull.connect(trackOne).connect(master);

  // The hiss is recorded onto track 1 with the bounce, so its fader moves the hiss too.
  const noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
  const grains = noise.getChannelData(0);
  for (let at = 0; at < grains.length; at++) grains[at] = Math.random() * 2 - 1;
  const hissSource = context.createBufferSource();
  hissSource.buffer = noise;
  hissSource.loop = true;
  const hiss = context.createGain();
  hiss.gain.value = 0;
  hissSource.connect(hiss).connect(trackOne);
  hissSource.start();

  const faders = buffers.map((_, index) => {
    const fader = context.createGain();
    fader.gain.value = index < options.mains.length ? 1 : 0;
    fader.connect(index < options.mains.length ? dull : master);
    return fader;
  });

  let sources: AudioBufferSourceNode[] = [];
  let bounced = false;
  /** Where playback stands while paused, in seconds. */
  let position = 0;
  /** The clock time at which position 0 was, or would have been, playing. */
  let zeroAt = 0;

  const glide = (param: AudioParam, value: number) => {
    param.cancelScheduledValues(context.currentTime);
    param.setTargetAtTime(value, context.currentTime, GLIDE_SEC);
  };

  const wrap = (seconds: number) => ((seconds % length) + length) % length;

  /** The hiss is heard only while the tape runs, as on a real machine. */
  const setHiss = () => glide(hiss.gain, bounced && sources.length > 0 ? dbToGain(options.hissDb) : 0);

  const stop = () => {
    for (const source of sources) {
      source.stop();
      source.disconnect();
    }
    sources = [];
    setHiss();
  };

  const start = () => {
    const at = context.currentTime + START_AHEAD_SEC;
    sources = buffers.map((buffer, index) => {
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.loopStart = 0;
      source.loopEnd = length;
      source.connect(faders[index]!);
      source.start(at, position);
      return source;
    });
    zeroAt = at - position;
    setHiss();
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
    duration: () => length,
    playing: () => sources.length > 0,
    setMix(mix) {
      bounced = mix.bounced;
      const levels = [...mix.levels, ...mix.extras];
      faders.forEach((fader, index) => glide(fader.gain, dbToGain(levels[index] ?? -Infinity)));
      glide(trackOne.gain, mix.bounced ? dbToGain(mix.trackOne) : 1);
      glide(dull.frequency, mix.bounced ? options.dullHz : OPEN_HZ);
      setHiss();
    },
    destroy() {
      stop();
      hissSource.stop();
      limiter.disconnect();
    },
  };
}
