/**
 * The parts of the tone engine that are pure logic: turning a line into
 * pitch and loudness curves, making the room's echo, and placing the seats.
 * No sound system is needed to run them.
 */
import type { NoteRange } from "./lesson";
import type { Random } from "./random";

/** Pitch and sounding at even steps through a take. Position runs from 0 to 1 across an instrument's range. */
export interface ToneLine {
  position: readonly number[];
  sounding: readonly boolean[];
}

export function midiHz(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

/** The pitch at a position in a range. Position is counted in pitch steps, so halfway is half the notes up. */
export function positionHz(position: number, range: NoteRange): number {
  return midiHz(range.lowMidi + Math.min(1, Math.max(0, position)) * (range.highMidi - range.lowMidi));
}

export interface CurveOptions {
  range: NoteRange;
  /** Loudness of a sounding note, from 0 to 1. */
  level: number;
  /** Seconds the whole line lasts. */
  totalSec: number;
  /** The line grows from this share of its loudness to all of it. 1, or left out, is steady. */
  swellFrom?: number;
  /** Seconds a note takes to swell in, and to die away. 0 starts and stops at once. */
  attackSec?: number;
  /** Strikes each note and lets it die away. */
  plucked?: boolean;
  /** Seconds between strikes while a plucked note is held. */
  strikeSec?: number;
}

export interface Curves {
  hz: Float32Array;
  gain: Float32Array;
  /** Seconds from one point of a curve to the next. */
  stepSec: number;
}

/** Curve points for each point of a line, so a note starts and stops quickly. */
const POINTS_PER_STEP = 4;
/** Seconds a plucked note takes to die away to about a third. */
const PLUCK_DECAY_SEC = 0.5;
/** A plucked note is short, so it is struck louder than a held one. */
const PLUCK_GAIN = 1.8;

/** The pitch and loudness of a line at every instant, ready to hand to the sound system. */
export function curvesOf(line: ToneLine, options: CurveOptions): Curves {
  const steps = line.position.length;
  const points = steps * POINTS_PER_STEP;
  const hz = new Float32Array(points);
  const gain = new Float32Array(points);
  const stepSec = options.totalSec / Math.max(1, points);
  const swellFrom = options.swellFrom ?? 1;
  const attack = options.attackSec ?? 0;
  const strike = Math.max(1, Math.round((options.strikeSec ?? 1) / stepSec));
  let envelope = 0;
  let before = 0;
  for (let i = 0; i < points; i++) {
    const x = i / POINTS_PER_STEP;
    const a = Math.min(steps - 1, Math.floor(x));
    const b = Math.min(steps - 1, a + 1);
    hz[i] = positionHz(line.position[a]! * (1 - (x - a)) + line.position[b]! * (x - a), options.range);
    const raw = line.sounding[a] ? options.level * (swellFrom + ((1 - swellFrom) * i) / points) : 0;
    if (options.plucked) {
      // A strike at the start of each note, and again on the beat while it is held.
      envelope = raw > 0 && (before === 0 || i % strike === 0) ? 1 : envelope * Math.exp(-stepSec / PLUCK_DECAY_SEC);
      gain[i] = raw * envelope * PLUCK_GAIN;
    } else if (attack > 0) {
      envelope += (raw - envelope) * Math.min(1, stepSec / attack);
      gain[i] = envelope;
    } else {
      gain[i] = raw;
    }
    before = raw;
  }
  // A line starts and ends in silence, so it neither clicks in nor is cut off.
  if (points > 0) {
    gain[0] = 0;
    gain[points - 1] = 0;
  }
  return { hz, gain, stepSec };
}

/** The curves from part of the way through, for a playback that starts in the middle. `from` runs from 0 to 1. */
export function curvesFrom(curves: Curves, from: number): Curves {
  const points = curves.hz.length;
  // The sound system needs at least two points to draw a curve.
  const start = Math.min(Math.max(0, points - 2), Math.floor(Math.min(1, Math.max(0, from)) * points));
  if (start === 0) return curves;
  const gain = curves.gain.slice(start);
  gain[0] = 0;
  return { hz: curves.hz.slice(start), gain, stepSec: curves.stepSec };
}

/** Early echoes off the walls, in milliseconds, for the left ear and the right. */
const REFLECTIONS_MS = [
  [11, 23, 37, 53, 71],
  [13, 29, 43, 61, 79],
] as const;

/**
 * The room's echo, for the left ear and the right: a burst of noise that
 * fades and dulls, after a few early echoes off the walls.
 */
export function roomEcho(sampleRate: number, seconds: number, random: Random): [Float32Array, Float32Array] {
  const length = Math.max(1, Math.floor(sampleRate * seconds));
  const side = (reflections: readonly number[]) => {
    const data = new Float32Array(length);
    let dull = 0;
    for (let i = 0; i < length; i++) {
      const t = i / length;
      dull += (random() * 2 - 1 - dull) * (0.6 - 0.5 * t);
      data[i] = dull * Math.exp(-6.9 * t) * Math.min(1, i / (sampleRate * 0.012));
    }
    for (const ms of reflections) {
      const i = Math.floor((sampleRate * ms) / 1000);
      if (i < length) data[i] = data[i]! + 0.6 * (1 - ms / 100);
    }
    return data;
  };
  return [side(REFLECTIONS_MS[0]), side(REFLECTIONS_MS[1])];
}

export interface SeatSettings {
  count: number;
  nearestM: number;
  farthestM: number;
  /** The seats sit in an arc this wide, centred in front of the listener. */
  arcDeg: number;
}

export interface SeatPlace {
  /** Metres to the listener's right. */
  x: number;
  /** Metres in front of the listener. Negative is behind. */
  front: number;
  /** 0 for the nearest seat, 1 for the farthest. */
  far: number;
}

function sharesNoFactor(a: number, b: number): boolean {
  while (b !== 0) [a, b] = [b, a % b];
  return a === 1;
}

/**
 * Where each seat is. The seats run in an arc from behind the listener on
 * the left, round the front, to behind on the right. Near and far seats are
 * mixed along the arc, so neither side is the distant one.
 */
export function seatPlaces(seats: SeatSettings): SeatPlace[] {
  const count = Math.max(1, Math.floor(seats.count));
  // Stepping through the distances by a number that shares no factor with the count visits each one once.
  const stride = [7, 5, 3, 2].find((step) => step < count && sharesNoFactor(step, count)) ?? 1;
  return Array.from({ length: count }, (_, seat) => {
    const angle = ((-seats.arcDeg / 2 + (seats.arcDeg * (seat + 0.5)) / count) * Math.PI) / 180;
    const far = count === 1 ? 0 : ((seat * stride) % count) / (count - 1);
    const distance = seats.nearestM + (seats.farthestM - seats.nearestM) * far;
    return { x: distance * Math.sin(angle), front: distance * Math.cos(angle), far };
  });
}
