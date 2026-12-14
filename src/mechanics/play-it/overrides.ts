/**
 * Debug mode lets the instructor tune an "Orchestra night" lesson's numbers
 * by playing, with no rebuild: add "?debug" and any of these to the address,
 * such as "?debug&bars=4&rushAhead=0.3".
 */
import type { PlayItLesson } from "../../foundation/lesson";

type Setter = (lesson: PlayItLesson, value: number) => void;

/** Numbers that must be above 0. Every other number may be 0. */
const ABOVE_ZERO: Record<string, Setter> = {
  bpm: (lesson, value) => (lesson.take.bpm = value),
  beats: (lesson, value) => (lesson.take.beatsPerBar = Math.round(value)),
  bars: (lesson, value) => (lesson.take.bars = Math.round(value)),
  players: (lesson, value) => (lesson.orchestra.players = Math.round(value)),
  seats: (lesson, value) => (lesson.sound.seats.count = Math.round(value)),
  roomSec: (lesson, value) => (lesson.sound.room.seconds = value),
  dragSpan: (lesson, value) => (lesson.controls.dragSpan = value),
  low: (lesson, value) => (lesson.instrument.lowMidi = value),
  high: (lesson, value) => (lesson.instrument.highMidi = value),
  earlyBar: (lesson, value) => (lesson.rules.earlyBeforeBar = value),
};

const ZERO_OR_MORE: Record<string, Setter> = {
  silent: (lesson, value) => (lesson.rules.silentOverBars = value),
  rushAhead: (lesson, value) => (lesson.rules.rushAhead = value),
  rushBars: (lesson, value) => (lesson.rules.rushOverBars = value),
  arriveAt: (lesson, value) => (lesson.rules.arriveAt = value),
  backDown: (lesson, value) => (lesson.rules.backDown = value),
  endAt: (lesson, value) => (lesson.rules.endBelow = value),
  behind: (lesson, value) => (lesson.cues.behind = value),
  headingDown: (lesson, value) => (lesson.cues.headingDown = value),
  countdownBars: (lesson, value) => (lesson.cues.countdownBars = value),
  room: (lesson, value) => (lesson.sound.room.level = value),
  nearest: (lesson, value) => (lesson.sound.seats.nearestM = value),
  farthest: (lesson, value) => (lesson.sound.seats.farthestM = value),
};

/** Every name the address accepts, for the debug note on screen. */
export const OVERRIDE_NAMES = [...Object.keys(ABOVE_ZERO), ...Object.keys(ZERO_OR_MORE)];

/** The lesson with the numbers given in the address in place of its own. */
export function withOverrides(lesson: PlayItLesson, params: URLSearchParams): PlayItLesson {
  const copy = structuredClone(lesson);
  const given = (name: string, least: number): number | undefined => {
    if (!params.has(name) || params.get(name) === "") return undefined;
    const value = Number(params.get(name));
    return Number.isFinite(value) && value >= least ? value : undefined;
  };
  for (const [name, set] of Object.entries(ABOVE_ZERO)) {
    const value = given(name, Number.MIN_VALUE);
    if (value !== undefined) set(copy, value);
  }
  for (const [name, set] of Object.entries(ZERO_OR_MORE)) {
    const value = given(name, 0);
    if (value !== undefined) set(copy, value);
  }
  // A shorter take keeps its last bars for arriving, unless the address says otherwise.
  if (copy.take.bars !== lesson.take.bars && given("earlyBar", Number.MIN_VALUE) === undefined) {
    const barsForArriving = lesson.take.bars - lesson.rules.earlyBeforeBar + 1;
    copy.rules.earlyBeforeBar = Math.max(1, copy.take.bars - barsForArriving + 1);
  }
  return copy;
}
