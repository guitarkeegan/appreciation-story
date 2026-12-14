/**
 * A path: one take as it is kept, in a results link and in browser storage.
 *
 * Pitch moves slowly, so it is kept a few times per bar. Whether the tone is
 * sounding changes quickly, so it is kept many times per bar. The recorder
 * builds a path from what it is told as the take is played. Plain TypeScript:
 * no screen, no clock, no sound.
 */
import { base64UrlToBytes, bytesToBase64Url } from "../../foundation/base64url";
import type { PlayItLesson } from "../../foundation/lesson";

/** How finely a path is kept. */
export type PathShape = Pick<PlayItLesson["take"], "bars" | "pitchPerBar" | "soundPerBar">;

export interface Path {
  /** The position at even steps through the take, from its first instant to its last, from 0 to 1 in steps of 1/255. */
  pitch: number[];
  /** Whether the tone sounded in each short slot of the take. */
  sound: boolean[];
}

/** The steps a kept pitch can take: one byte in a link. */
const PITCH_STEPS = 255;

/** One more than the steps in a take, because the position at the very end is kept too. */
export function pitchCount(shape: PathShape): number {
  return shape.bars * shape.pitchPerBar + 1;
}

export function soundCount(shape: PathShape): number {
  return shape.bars * shape.soundPerBar;
}

function kept(position: number): number {
  return Math.round(Math.min(1, Math.max(0, position)) * PITCH_STEPS) / PITCH_STEPS;
}

export interface Recorder {
  /**
   * Tells the recorder what is true from this time on: the position, and
   * whether the tone is sounding. Time is in bars since the take began and
   * never goes back. Call it when either changes, and on every screen frame.
   */
  update(bar: number, position: number, sounding: boolean): void;
  /** The take as kept, up to the last update. What was never reached is silent, at the last position. */
  path(): Path;
}

export function createRecorder(shape: PathShape): Recorder {
  const pitches = pitchCount(shape);
  const slots = soundCount(shape);
  const pitch: number[] = [];
  /** Bars of sound in each slot, and bars recorded in each slot. */
  const sounded = new Float64Array(slots);
  const covered = new Float64Array(slots);
  const slotBars = 1 / shape.soundPerBar;
  let lastBar = 0;
  let position: number | undefined;
  let sounding = false;

  /**
   * Shares the time since the last update among every slot it covered. If
   * the screen skips a frame, the slots in between still get their time, and
   * are not kept as a rest the student never played.
   */
  const credit = (until: number) => {
    const last = Math.min(slots - 1, Math.floor(until / slotBars));
    for (let slot = Math.max(0, Math.floor(lastBar / slotBars)); slot <= last; slot++) {
      const share = Math.min(until, (slot + 1) * slotBars) - Math.max(lastBar, slot * slotBars);
      if (share <= 0) continue;
      covered[slot] = covered[slot]! + share;
      if (sounding) sounded[slot] = sounded[slot]! + share;
    }
  };

  return {
    update(bar, nextPosition, nextSounding) {
      const until = Math.min(shape.bars, Math.max(lastBar, bar));
      credit(until);
      // A pitch sample holds the position at its own instant, which is the one set before this update.
      while (pitch.length < pitches && pitch.length / shape.pitchPerBar < until) {
        pitch.push(kept(position ?? nextPosition));
      }
      lastBar = until;
      position = nextPosition;
      sounding = nextSounding;
    },
    path() {
      const rest = kept(position ?? 0);
      return {
        pitch: Array.from({ length: pitches }, (_, index) => pitch[index] ?? rest),
        // A slot counts as sounding when the tone was on for most of it.
        sound: Array.from(sounded, (bars, slot) => covered[slot]! > 0 && bars / covered[slot]! > 0.5),
      };
    },
  };
}

/** A path as text for a link: one byte for each pitch, then one bit for each sound slot. */
export function encodePath(path: Path): string {
  const bytes = new Uint8Array(path.pitch.length + Math.ceil(path.sound.length / 8));
  path.pitch.forEach((position, index) => {
    bytes[index] = Math.round(kept(position) * PITCH_STEPS);
  });
  path.sound.forEach((on, slot) => {
    if (on) bytes[path.pitch.length + (slot >> 3)]! |= 0x80 >> (slot & 7);
  });
  return bytesToBase64Url(bytes);
}

/** Reads a path back. Nothing when the text is not a path of this shape. */
export function decodePath(encoded: string, shape: PathShape): Path | undefined {
  const pitches = pitchCount(shape);
  const slots = soundCount(shape);
  let bytes: Uint8Array;
  try {
    bytes = base64UrlToBytes(encoded);
  } catch {
    return undefined;
  }
  if (bytes.length !== pitches + Math.ceil(slots / 8)) return undefined;
  return {
    pitch: Array.from(bytes.subarray(0, pitches), (byte) => byte / PITCH_STEPS),
    sound: Array.from({ length: slots }, (_, slot) => (bytes[pitches + (slot >> 3)]! & (0x80 >> (slot & 7))) !== 0),
  };
}

/**
 * A line: a path laid out on the fine grid of sound slots, with the pitch
 * drawn straight from each kept position to the next. The players and the
 * playback work on lines.
 */
export interface Line {
  position: number[];
  sounding: boolean[];
}

export function lineOf(path: Path): Line {
  const slots = path.sound.length;
  const end = path.pitch.length - 1;
  const position = Array.from({ length: slots }, (_, slot) => {
    if (end < 0) return 0;
    const x = (slot / slots) * end;
    const a = Math.floor(x);
    const b = Math.min(end, a + 1);
    return path.pitch[a]! * (1 - (x - a)) + path.pitch[b]! * (x - a);
  });
  return { position, sounding: [...path.sound] };
}

/** Whether a path has any sound in it at all. */
export function hasSound(path: Path): boolean {
  return path.sound.some(Boolean);
}
