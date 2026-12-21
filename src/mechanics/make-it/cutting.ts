/**
 * Cutting a tape loop: pure logic, with no screen, clock, sound or storage.
 *
 * The student marks where a loop starts and ends, by ear, and moves the ends
 * until the loop goes round in time. Only its length is judged: it must be a
 * whole number of the recording's own bars, wherever it starts. Once it
 * passes, the student treats it, and that part is not judged at all.
 */
import type { LoopChain, CutLoopLesson } from "../../foundation/lesson";
import { barAt, timeAtBar } from "../../foundation/loop-math";

export type End = "start" | "end";

/** What the browser remembers about a lesson, so a reload loses nothing. */
export interface LoopProgress {
  /** Random attempt code, so a copied result is visible as a duplicate. */
  code: string;
  /** Where the loop starts and ends on the tape, in seconds. Absent until marked. */
  start?: number;
  end?: number;
  /** Marks, nudges and drags so far. */
  adjustments: number;
  checks: number;
  /** How far off the loop's length was at the first check, in milliseconds. Above 0 is too long. */
  first?: number;
  /** The same at the latest check. */
  last?: number;
  /** The loop as it was at the latest check: the one that is handed in. The ends may have moved since. */
  checked?: { start: number; end: number };
  passed: boolean;
  /** The option chosen for each treatment, in the lesson's order. 0 is the plain loop. */
  chosen: number[];
  /** The other tracks are switched in over the loop. */
  over: boolean;
  /** The lesson's content version when the first check was made. */
  version?: number;
  /** Seconds since 1970 of the latest check. */
  t?: number;
}

/** The chain that does nothing. */
export const PLAIN: LoopChain = {
  reverse: false,
  rate: 1,
  echo: 0,
  echoSec: 0.3,
  echoFeedback: 0,
  spin: 0,
  spinHz: 1,
};

export function newProgress(code: string, lesson: CutLoopLesson): LoopProgress {
  return { code, adjustments: 0, checks: 0, passed: false, chosen: lesson.treatments.map(() => 0), over: false };
}

/** Stored progress, if it still fits the lesson: one choice for each treatment, each of them an option it has. */
export function fitsLesson(stored: LoopProgress | undefined, lesson: CutLoopLesson): stored is LoopProgress {
  return (
    stored !== undefined &&
    typeof stored.adjustments === "number" &&
    Array.isArray(stored.chosen) &&
    stored.chosen.length === lesson.treatments.length &&
    stored.chosen.every((option, index) => lesson.treatments[index]!.options[option] !== undefined)
  );
}

/** Whether both ends are marked. */
export function isCut(progress: LoopProgress): progress is LoopProgress & { start: number; end: number } {
  return progress.start !== undefined && progress.end !== undefined;
}

/**
 * How far a loop's length is from a whole number of bars, in milliseconds:
 * above 0 is too long. The bars are the recording's own, counted from where
 * the loop starts, so a band that speeds up or slows down is measured as it
 * played. `bars` is the allowed length it is nearest to.
 */
export function judgeLoop(
  lesson: Pick<CutLoopLesson, "bars">,
  lines: readonly number[],
  start: number,
  end: number,
): { offMs: number; bars: number } {
  const from = barAt(lines, start);
  return lesson.bars
    .map((bars) => ({ bars, offMs: (end - timeAtBar(lines, from + bars)) * 1000 }))
    .reduce((best, next) => (Math.abs(next.offMs) < Math.abs(best.offMs) ? next : best));
}

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/**
 * Puts one end of the loop at a time on the tape, `length` seconds long, and
 * counts it as one adjustment. A loop that has passed is not changed.
 *
 * A new start that leaves no room before the end removes the end, which the
 * student then marks again. An end with no start before it is refused.
 */
export function place(
  progress: LoopProgress,
  lesson: Pick<CutLoopLesson, "minLoopSec">,
  which: End,
  seconds: number,
  length: number,
): LoopProgress {
  if (progress.passed) return progress;
  const counted = { ...progress, adjustments: progress.adjustments + 1 };
  if (which === "start") {
    const start = clamp(seconds, 0, length - lesson.minLoopSec);
    const fits = progress.end !== undefined && progress.end >= start + lesson.minLoopSec;
    return { ...counted, start, end: fits ? progress.end : undefined };
  }
  if (progress.start === undefined || seconds < progress.start + lesson.minLoopSec) return progress;
  return { ...counted, end: Math.min(seconds, length) };
}

/**
 * Takes both marks off the tape, so the student can mark again. What has been
 * counted and checked so far stays. A loop that has passed is not changed.
 */
export function clearMarks(progress: LoopProgress): LoopProgress {
  if (progress.passed) return progress;
  return { ...progress, start: undefined, end: undefined };
}

/** Moves one end of a marked loop by a few milliseconds, as far as the other end and the tape allow. */
export function nudge(
  progress: LoopProgress,
  lesson: Pick<CutLoopLesson, "minLoopSec">,
  which: End,
  ms: number,
  length: number,
): LoopProgress {
  if (progress.passed || !isCut(progress)) return progress;
  const moved =
    which === "start"
      ? { start: clamp(progress.start + ms / 1000, 0, progress.end - lesson.minLoopSec) }
      : { end: clamp(progress.end + ms / 1000, progress.start + lesson.minLoopSec, length) };
  // A press that moves nothing, at the end of the tape or against the other end, is not an adjustment.
  if (moved.start === progress.start || moved.end === progress.end) return progress;
  return { ...progress, ...moved, adjustments: progress.adjustments + 1 };
}

/** Checks the loop. `now` is in seconds since 1970. Nothing happens until both ends are marked. */
export function recordCheck(
  progress: LoopProgress,
  lesson: CutLoopLesson,
  lines: readonly number[],
  now: number,
): LoopProgress {
  if (progress.passed || !isCut(progress)) return progress;
  const { offMs } = judgeLoop(lesson, lines, progress.start, progress.end);
  return {
    ...progress,
    checks: progress.checks + 1,
    first: progress.first ?? offMs,
    last: offMs,
    checked: { start: progress.start, end: progress.end },
    passed: Math.abs(offMs) <= lesson.withinMs,
    version: progress.checks > 0 ? progress.version : lesson.contentVersion,
    t: now,
  };
}

/** Picks an option of a treatment. Only a loop that has passed is treated. */
export function choose(progress: LoopProgress, lesson: CutLoopLesson, treatment: number, option: number): LoopProgress {
  if (!progress.passed || lesson.treatments[treatment]?.options[option] === undefined) return progress;
  return { ...progress, chosen: progress.chosen.map((old, index) => (index === treatment ? option : old)) };
}

export function setOver(progress: LoopProgress, on: boolean): LoopProgress {
  return progress.passed ? { ...progress, over: on } : progress;
}

/** What the loop is sent through, from the options chosen. An option the lesson no longer has counts as the plain one. */
export function chainOf(lesson: Pick<CutLoopLesson, "treatments">, chosen: readonly number[]): LoopChain {
  return lesson.treatments.reduce<LoopChain>(
    (chain, treatment, index) => ({ ...chain, ...treatment.options[chosen[index] ?? 0]?.chain }),
    PLAIN,
  );
}

/** The names of the options chosen that are not the plain loop, such as "Tape speed: Half". */
export function treatmentWords(lesson: Pick<CutLoopLesson, "treatments">, chosen: readonly number[]): string[] {
  return lesson.treatments.flatMap((treatment, index) => {
    const option = chosen[index] ?? 0;
    const picked = treatment.options[option];
    return option > 0 && picked ? [`${treatment.name}: ${picked.name}`] : [];
  });
}
