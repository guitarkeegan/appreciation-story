/**
 * The take rules for the "Play it" mechanic: when a take is ruined, and the
 * text cues that guide a climb. Pure logic: no screen, no clock, no sound.
 *
 * Position is the fraction of the instrument's range covered, from 0 to 1,
 * counted in pitch steps. Time is counted in bars since the take began, so
 * 1.5 is halfway through the second bar. Every threshold comes from the
 * lesson data.
 */
import type { PlayItLesson } from "../../foundation/lesson";

export type TakeRules = PlayItLesson["rules"];
export type CueRules = PlayItLesson["cues"];
export type TakeShape = Pick<PlayItLesson["take"], "bpm" | "beatsPerBar" | "bars">;

/** "free": any shape is allowed. "climb": rise from the bottom of the range to the top. */
export type TakeKind = "free" | "climb";

export type RuinReason = "not-started" | "silent" | "rushing" | "early" | "down" | "short" | "left";

/** One instant of a take. */
export interface Moment {
  /** Bars since the take began. */
  bar: number;
  position: number;
  sounding: boolean;
}

/** What the rules need to remember of the take so far. */
export interface TakeSoFar {
  /** The highest position reached. */
  highest: number;
  /** The tone has sounded at least once. */
  started: boolean;
  /** When the current silence began, in bars. Absent while the tone sounds. */
  silentSince?: number;
  /** When the student got too far ahead of time and stayed there, in bars. Absent otherwise. */
  rushingSince?: number;
}

export function barSeconds(shape: TakeShape): number {
  return (60 / shape.bpm) * shape.beatsPerBar;
}

export function takeSeconds(shape: TakeShape): number {
  return barSeconds(shape) * shape.bars;
}

/** The fraction of the take that has passed, from 0 to 1. */
export function timeFraction(bar: number, shape: TakeShape): number {
  return Math.min(1, Math.max(0, bar / shape.bars));
}

/** A take that is about to begin, with the pitch at `position`. */
export function newTake(position: number): TakeSoFar {
  return { highest: position, started: false, silentSince: 0 };
}

/** How far ahead of time a position is. Negative when it is behind. */
export function aheadBy(moment: Moment, shape: TakeShape): number {
  return moment.position - timeFraction(moment.bar, shape);
}

/** The take so far, with one more moment taken in. */
export function advance(soFar: TakeSoFar, moment: Moment, rules: TakeRules, shape: TakeShape): TakeSoFar {
  const rushing = aheadBy(moment, shape) > rules.rushAhead;
  return {
    highest: Math.max(soFar.highest, moment.position),
    started: soFar.started || moment.sounding,
    silentSince: moment.sounding ? undefined : (soFar.silentSince ?? moment.bar),
    rushingSince: rushing ? (soFar.rushingSince ?? moment.bar) : undefined,
  };
}

// ----- The rules, one at a time. Each is given the take with the moment already taken in. -----

/** Not started, or not sounding, for longer than the limit. The only rule in a free take. */
export function silentTooLong(soFar: TakeSoFar, moment: Moment, rules: TakeRules): boolean {
  return soFar.silentSince !== undefined && moment.bar - soFar.silentSince > rules.silentOverBars;
}

/** Further ahead of time than allowed, for longer than allowed. */
export function rushing(soFar: TakeSoFar, moment: Moment, rules: TakeRules): boolean {
  return soFar.rushingSince !== undefined && moment.bar - soFar.rushingSince > rules.rushOverBars;
}

/** At the top before the bar from which arriving is allowed. Bar 23 begins when 22 bars have passed. */
export function arrivedEarly(moment: Moment, rules: TakeRules): boolean {
  return moment.position >= rules.arriveAt && moment.bar < rules.earlyBeforeBar - 1;
}

/** Further below the highest point so far than a dip may go. */
export function wentBackDown(soFar: TakeSoFar, moment: Moment, rules: TakeRules): boolean {
  return moment.position < soFar.highest - rules.backDown;
}

/** Why a take is ruined at this moment, or nothing. */
export function ruinAt(kind: TakeKind, soFar: TakeSoFar, moment: Moment, rules: TakeRules): RuinReason | undefined {
  if (silentTooLong(soFar, moment, rules)) return soFar.started ? "silent" : "not-started";
  if (kind !== "climb") return undefined;
  if (wentBackDown(soFar, moment, rules)) return "down";
  if (arrivedEarly(moment, rules)) return "early";
  if (rushing(soFar, moment, rules)) return "rushing";
  return undefined;
}

/** Why a take is ruined when its last bar ends, or nothing. A climb must be near the top. */
export function ruinAtEnd(kind: TakeKind, position: number, rules: TakeRules): RuinReason | undefined {
  return kind === "climb" && position < rules.endBelow ? "short" : undefined;
}

/** A climb that is complete, and ended a little short of the top. */
export function endedShort(position: number, rules: TakeRules): boolean {
  return position >= rules.endBelow && position < rules.arriveAt;
}

// ----- The text cues. They guide a climb and fail nothing. -----

export type Cue = { kind: "behind" } | { kind: "down" } | { kind: "countdown"; barsLeft: number; percent: number };

/** So far behind time that the top is out of reach at this pace. */
export function fallingBehind(moment: Moment, cues: CueRules, shape: TakeShape): boolean {
  return -aheadBy(moment, shape) > cues.behind;
}

/** Below the highest point so far by more than a wobble. */
export function headingDown(soFar: TakeSoFar, moment: Moment, cues: CueRules): boolean {
  return moment.position < soFar.highest - cues.headingDown;
}

/** In the final bars: the bars left, counting the one being played, and the height reached. */
export function countdown(
  moment: Moment,
  cues: CueRules,
  shape: TakeShape,
): { barsLeft: number; percent: number } | undefined {
  const barsLeft = shape.bars - Math.min(shape.bars - 1, Math.floor(moment.bar));
  if (barsLeft > cues.countdownBars) return undefined;
  return { barsLeft, percent: Math.round(moment.position * 100) };
}

/** The one cue to show at this moment of a climb, the most urgent first. */
export function cueAt(soFar: TakeSoFar, moment: Moment, cues: CueRules, shape: TakeShape): Cue | undefined {
  if (fallingBehind(moment, cues, shape)) return { kind: "behind" };
  if (headingDown(soFar, moment, cues)) return { kind: "down" };
  const last = countdown(moment, cues, shape);
  return last ? { kind: "countdown", ...last } : undefined;
}
