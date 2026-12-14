/**
 * The tone engine: tones the app makes itself, with the browser's audio
 * system. A live tone the student plays, lines played back on the audio
 * clock, seats around the listener, a room and a limiter.
 *
 * Plain TypeScript, outside the screen's reactive state. Browsers block
 * audio until the user acts, so `wake` must be called from a tap or key
 * press. If the sound system is unavailable every call does nothing, and
 * nothing throws: an activity must still run for a student without sound.
 *
 * What is pure logic, such as turning a line into curves, is in tone-curves.ts.
 */
import { audioContext, unlockAudio } from "./audio";
import type { NoteRange, VoiceSettings } from "./lesson";
import { randomFrom } from "./random";
import {
  curvesFrom,
  curvesOf,
  positionHz,
  roomEcho,
  seatPlaces,
  type SeatSettings,
  type ToneLine,
} from "./tone-curves";

export interface ToneSettings {
  room: {
    /** How much of the room is heard, from 0 to 1. */
    level: number;
    /** Seconds the echo lasts. */
    seconds: number;
    /** The share of the listener's own tone sent to the room. */
    ownSend: number;
  };
  seats: SeatSettings;
}

/** A tone that sounds while the student holds it. */
export interface LiveTone {
  /** Starts the tone at once. Call it from the input event itself, not on the next screen frame. */
  start(): void;
  stop(): void;
  /** Moves the pitch to a position in the range, from 0 to 1. */
  pitch(position: number): void;
  /** Sets how loud the tone is while it sounds, from 0 to 1. */
  level(level: number): void;
  /** Stops the tone for good. */
  dispose(): void;
}

/** One line of a playback: what is played, on what, and from where. */
export interface PlayedLine {
  line: ToneLine;
  range: NoteRange;
  voice: VoiceSettings;
  /** Loudness of a sounding note, from 0 to 1. */
  level: number;
  /**
   * The seat it is heard from, counted from 0. Left out, it is the
   * listener's own instrument: close and mostly direct.
   */
  seat?: number;
  /** How far out of tune it is, in hundredths of a semitone. */
  tuningCents?: number;
  /** Its filter is this many times its voice's. */
  brightness?: number;
  /** Seconds between strikes of a held note, for a plucked voice. */
  strikeSec?: number;
}

export interface PlayOptions {
  /** Seconds the whole of every line lasts. */
  totalSec: number;
  /** Every line grows from this share of its loudness to all of it. Left out, the loudness is steady. */
  swellFrom?: number;
  /** Where to start, from 0 to 1. Left out, the start. */
  from?: number;
}

export interface Playback {
  /** How far through the lines the playback is, from 0 to 1. It reaches 1 when it is over. */
  progress(): number;
  stop(): void;
}

export interface ClickBeat {
  /** Seconds after the first beat. */
  atSec: number;
  /** A downbeat, or a count-in beat: higher and louder. */
  strong: boolean;
}

export interface ToneEngine {
  /** Unlocks the sound system. Call it from a tap or a key press, before the first sound. */
  wake(): void;
  /** Whether sound can be heard now. False until `wake`, and where there is no sound system. */
  running(): boolean;
  /** A tone for the student to play. Nothing where there is no sound system, or before `wake`. */
  live(voice: VoiceSettings, range: NoteRange, level: number): LiveTone | undefined;
  /**
   * Schedules soft clicks, the first of them `delaySec` from now. The return
   * value stops any that have not sounded yet.
   */
  clicks(beats: readonly ClickBeat[], delaySec: number): () => void;
  /** Plays lines together, starting `delaySec` from now. */
  play(lines: readonly PlayedLine[], options: PlayOptions, delaySec: number): Playback;
  /** Stops every click and playback, and silences every live tone. */
  stopAll(): void;
}

/** How quickly the live tone follows the pitch: fast enough to feel direct, slow enough not to zip. */
const PITCH_GLIDE_SEC = 0.02;
const DEFAULT_VIBRATO_HZ = 5.5;
const DEFAULT_Q = 0.7;
/** The room's echo is dulled, as a hall's is. */
const ROOM_TONE_HZ = 4500;
/** The distance, in metres, at which a seat is as loud as its level says. */
const SEAT_REFERENCE_M = 2;
const CLICK = { strong: { hz: 1500, gain: 0.3 }, soft: { hz: 1000, gain: 0.12 } };

interface Graph {
  context: AudioContext;
  /** Everything goes through here, then the limiter. */
  master: GainNode;
  roomIn: GainNode;
  /** The listener's own instrument: close and mostly direct. */
  own: GainNode;
  waves: WeakMap<readonly number[], PeriodicWave>;
}

interface Voice {
  oscillator: OscillatorNode;
  wobble: OscillatorNode;
  gain: GainNode;
  /** Disconnects the voice from whatever it plays into. */
  nodes: AudioNode[];
}

function buildGraph(context: AudioContext, settings: ToneSettings): Graph {
  const limiter = new DynamicsCompressorNode(context, { threshold: -12, ratio: 12, attack: 0.003, release: 0.25 });
  const master = new GainNode(context, { gain: 0.9 });
  master.connect(limiter).connect(context.destination);

  // The room: every sound sends a share of itself here.
  const room = new ConvolverNode(context);
  const [left, right] = roomEcho(context.sampleRate, settings.room.seconds, randomFrom(1));
  const echo = context.createBuffer(2, left.length, context.sampleRate);
  echo.getChannelData(0).set(left);
  echo.getChannelData(1).set(right);
  room.buffer = echo;
  const roomIn = new GainNode(context);
  const roomTone = new BiquadFilterNode(context, { type: "lowpass", frequency: ROOM_TONE_HZ });
  roomIn.connect(room).connect(roomTone).connect(master);

  const own = new GainNode(context);
  const ownSend = new GainNode(context, { gain: settings.room.level * settings.room.ownSend });
  own.connect(master);
  own.connect(ownSend).connect(roomIn);

  return { context, master, roomIn, own, waves: new WeakMap() };
}

/** The tone colour of a list of overtone strengths. */
function waveOf(graph: Graph, overtones: readonly number[]): PeriodicWave {
  let wave = graph.waves.get(overtones);
  if (!wave) {
    wave = graph.context.createPeriodicWave(
      new Float32Array(overtones.length + 1),
      new Float32Array([0, ...overtones]),
    );
    graph.waves.set(overtones, wave);
  }
  return wave;
}

/** One voice, silent until its gain is raised: an oscillator, its vibrato, a filter and a gain. */
function makeVoice(graph: Graph, out: AudioNode, voice: VoiceSettings, tuningCents = 0, brightness = 1): Voice {
  const { context } = graph;
  const oscillator = new OscillatorNode(context, { type: "sawtooth", detune: tuningCents });
  if (voice.overtones) oscillator.setPeriodicWave(waveOf(graph, voice.overtones));
  const filter = new BiquadFilterNode(context, {
    type: voice.filter ?? "lowpass",
    frequency: voice.cutoffHz * brightness,
    Q: voice.q ?? DEFAULT_Q,
  });
  const gain = new GainNode(context, { gain: 0 });
  const wobble = new OscillatorNode(context, { frequency: voice.vibratoHz ?? DEFAULT_VIBRATO_HZ });
  const depth = new GainNode(context, { gain: voice.vibratoCents });
  wobble.connect(depth).connect(oscillator.detune);
  oscillator.connect(filter).connect(gain).connect(out);
  return { oscillator, wobble, gain, nodes: [oscillator, wobble, depth, filter, gain] };
}

function silence(voice: Voice): void {
  for (const source of [voice.oscillator, voice.wobble]) {
    try {
      source.stop();
    } catch {
      /* it never started */
    }
  }
  for (const node of voice.nodes) node.disconnect();
}

/** A playback with no sound still runs, so its drawing can be followed. It keeps time by the page's clock. */
function timeKeeper(totalSec: number, from: number, delaySec: number, stop: () => void): Playback {
  const startedAt = performance.now() + delaySec * 1000;
  let stopped = false;
  return {
    progress() {
      if (stopped || totalSec <= 0) return 1;
      const elapsed = Math.max(0, performance.now() - startedAt) / 1000;
      return Math.min(1, from + elapsed / totalSec);
    },
    stop() {
      if (stopped) return;
      stopped = true;
      stop();
    },
  };
}

export function createToneEngine(settings: ToneSettings): ToneEngine {
  let graph: Graph | undefined;
  /** Every click track and playback that may still sound, each as the way to stop it. */
  const stops = new Set<() => void>();
  /** Every live tone, each as the way to silence it. */
  const tones = new Set<LiveTone>();

  /** The graph, built the first time it is needed after the sound system is unlocked. */
  const ready = (): Graph | undefined => {
    const context = audioContext();
    if (!context) return undefined;
    if (graph?.context === context) return graph;
    try {
      graph = buildGraph(context, settings);
    } catch {
      graph = undefined;
    }
    return graph;
  };

  /** Runs something that makes sound. A failure in the sound system must never stop the activity. */
  const quietly = <T>(make: () => T, otherwise: T): T => {
    try {
      return make();
    } catch (problem) {
      // Said in the console, so a fault in the sound is not mistaken for silence.
      console.warn("The tone engine could not make a sound.", problem);
      return otherwise;
    }
  };

  const live = (voice: VoiceSettings, range: NoteRange, startLevel: number): LiveTone | undefined => {
    const g = ready();
    if (!g) return undefined;
    const made = quietly(() => {
      const built = makeVoice(g, g.own, voice);
      built.oscillator.start();
      built.wobble.start();
      return built;
    }, undefined);
    if (!made) return undefined;
    // The same time for swelling in and for dying away. Never 0, which the sound system refuses.
    const swell = Math.max(0.005, voice.attackSec);
    let level = startLevel;
    let on = false;
    const setGain = () => made.gain.gain.setTargetAtTime(on ? level : 0, g.context.currentTime, swell);
    const tone: LiveTone = {
      start() {
        on = true;
        quietly(setGain, undefined);
      },
      stop() {
        on = false;
        quietly(setGain, undefined);
      },
      pitch(position) {
        quietly(() => {
          const frequency = made.oscillator.frequency;
          const now = g.context.currentTime;
          // While the tone sounds the pitch glides. While it is silent it jumps, so a new note starts on its own pitch.
          if (on) frequency.setTargetAtTime(positionHz(position, range), now, PITCH_GLIDE_SEC);
          else {
            frequency.cancelScheduledValues(now);
            frequency.setValueAtTime(positionHz(position, range), now);
          }
        }, undefined);
      },
      level(next) {
        level = next;
        if (on) quietly(setGain, undefined);
      },
      dispose() {
        tones.delete(tone);
        quietly(() => silence(made), undefined);
      },
    };
    tones.add(tone);
    return tone;
  };

  const clicks = (beats: readonly ClickBeat[], delaySec: number): (() => void) => {
    const g = ready();
    if (!g) return () => {};
    return quietly(
      () => {
        const bus = new GainNode(g.context);
        bus.connect(g.master);
        const first = g.context.currentTime + delaySec;
        for (const beat of beats) {
          const { hz, gain } = beat.strong ? CLICK.strong : CLICK.soft;
          const at = first + beat.atSec;
          const oscillator = new OscillatorNode(g.context, { type: "square", frequency: hz });
          const envelope = new GainNode(g.context, { gain: 0 });
          envelope.gain.setValueAtTime(gain, at);
          envelope.gain.exponentialRampToValueAtTime(0.0001, at + 0.04);
          oscillator.connect(envelope).connect(bus);
          oscillator.start(at);
          oscillator.stop(at + 0.05);
        }
        const stop = () => {
          stops.delete(stop);
          bus.disconnect();
        };
        stops.add(stop);
        return stop;
      },
      () => {},
    );
  };

  /** The seats of one playback: each goes to the listener through its placement, and into the room. */
  const makeSeats = (g: Graph): { input: GainNode; far: number; nodes: AudioNode[] }[] =>
    seatPlaces(settings.seats).map((place) => {
      const panner = new PannerNode(g.context, {
        // The browser's binaural placement: how the head and outer ear filter a sound from each direction.
        panningModel: "HRTF",
        distanceModel: "inverse",
        refDistance: SEAT_REFERENCE_M,
        positionX: place.x,
        positionY: 0,
        positionZ: -place.front,
      });
      const input = new GainNode(g.context);
      // A far seat sends more of itself to the room than a near one: the ear's main cue for distance.
      const send = new GainNode(g.context, { gain: settings.room.level * (0.25 + 0.75 * place.far) });
      // The room's sound follows a near player later than a far one.
      const gap = new DelayNode(g.context, { delayTime: 0.03 - 0.02 * place.far });
      input.connect(panner).connect(g.master);
      input.connect(send).connect(gap).connect(g.roomIn);
      return { input, far: place.far, nodes: [input, panner, send, gap] };
    });

  const play = (lines: readonly PlayedLine[], options: PlayOptions, delaySec: number): Playback => {
    const from = Math.min(1, Math.max(0, options.from ?? 0));
    const seconds = options.totalSec * (1 - from);
    const voices: Voice[] = [];
    const seatNodes: AudioNode[] = [];
    const freeSound = () => {
      for (const voice of voices.splice(0)) quietly(() => silence(voice), undefined);
      for (const node of seatNodes.splice(0)) node.disconnect();
    };
    const playback = timeKeeper(options.totalSec, from, delaySec, () => {
      stops.delete(playback.stop);
      freeSound();
    });
    stops.add(playback.stop);
    // Once the lines are over and the room has rung out, let go of the voices.
    setTimeout(
      () => {
        stops.delete(playback.stop);
        freeSound();
      },
      (delaySec + seconds + settings.room.seconds + 0.5) * 1000,
    );
    const g = ready();
    if (!g || seconds <= 0) return playback;
    quietly(() => {
      const seats = lines.some((played) => played.seat !== undefined) ? makeSeats(g) : [];
      for (const seat of seats) seatNodes.push(...seat.nodes);
      const at = g.context.currentTime + delaySec;
      for (const played of lines) {
        const seat = played.seat === undefined ? undefined : seats[played.seat % seats.length];
        // A far player sounds duller.
        const brightness = (played.brightness ?? 1) * (seat ? 1.2 - 0.6 * seat.far : 1);
        const voice = makeVoice(g, seat ? seat.input : g.own, played.voice, played.tuningCents, brightness);
        voices.push(voice);
        const curves = curvesFrom(
          curvesOf(played.line, {
            range: played.range,
            level: played.level,
            totalSec: options.totalSec,
            swellFrom: options.swellFrom,
            attackSec: played.voice.attackSec,
            plucked: played.voice.plucked,
            strikeSec: played.strikeSec,
          }),
          from,
        );
        voice.oscillator.frequency.setValueCurveAtTime(curves.hz, at, seconds);
        voice.gain.gain.setValueCurveAtTime(curves.gain, at, seconds);
        for (const source of [voice.oscillator, voice.wobble]) {
          source.start(at);
          source.stop(at + seconds + 0.1);
        }
      }
    }, undefined);
    return playback;
  };

  return {
    wake() {
      unlockAudio();
      ready();
    },
    running() {
      return audioContext()?.state === "running";
    },
    live,
    clicks,
    play,
    stopAll() {
      for (const stop of [...stops]) stop();
      for (const tone of tones) tone.stop();
    },
  };
}
