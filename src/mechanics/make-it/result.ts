/**
 * A tape loop as it travels in a results link, and how it is read back.
 *
 * The link keeps the loop itself, so the result page can play it, and what
 * the student was told: how far off its length was at the first check and at
 * the latest. The result page never judges the loop again, so a changed
 * tolerance does not change what a student was told. Short keys keep the
 * link short.
 */
import { findLesson, type LoopChain, type CutLoopLesson } from "../../foundation/lesson";
import { assignmentCode } from "../../foundation/lesson-link";
import type { ResultEnvelope } from "../../foundation/result-link";
import { chainOf, treatmentWords, type LoopProgress } from "./cutting";

export interface MakeItDetail {
  /** Where the loop started and ended on the tape at the latest check, in milliseconds. */
  s: number;
  e: number;
  /** How far off the loop's length was at the first check, in milliseconds. Above 0 is too long. */
  f: number;
  /** The same at the latest check. */
  l: number;
  /** Marks, nudges and drags. */
  j: number;
  /** The loop passed: 1 or 0. */
  ok: 0 | 1;
  /** The option chosen for each treatment, in the lesson's order. */
  x: number[];
  /** The other tracks were switched in: 1 or 0. */
  o: 0 | 1;
  /** Present for a result made in debug mode. */
  dbg?: 1;
}

/** Undefined until there is a check to hand in and a name to put on it. */
export function toEnvelope(
  lesson: CutLoopLesson,
  progress: LoopProgress,
  debug: boolean,
  name: string,
): ResultEnvelope<MakeItDetail> | undefined {
  const { checked } = progress;
  if (!checked || progress.first === undefined || progress.last === undefined || !progress.t || !name) {
    return undefined;
  }
  return {
    a: lesson.id,
    // The version the first check was judged under, which may be older than the lesson is now.
    c: progress.version ?? lesson.contentVersion,
    t: progress.t,
    k: progress.code,
    n: progress.checks,
    w: name,
    d: {
      // The loop that was checked, so the numbers and the sound are of the same loop.
      s: Math.round(checked.start * 1000),
      e: Math.round(checked.end * 1000),
      f: Math.round(progress.first),
      l: Math.round(progress.last),
      j: progress.adjustments,
      ok: progress.passed ? 1 : 0,
      x: progress.chosen,
      o: progress.over ? 1 : 0,
      ...(debug ? { dbg: 1 as const } : {}),
    },
  };
}

export interface LoopResult {
  lesson: CutLoopLesson;
  /** The assignment code of the lesson as it is now: all of its data. */
  code: string;
  complete: boolean;
  /** Where the loop starts and ends on the tape, in seconds. */
  start: number;
  end: number;
  firstOffMs: number;
  lastOffMs: number;
  adjustments: number;
  checks: number;
  /** The treatments used, such as "Tape speed: Half". */
  treatments: string[];
  chain: LoopChain;
  over: boolean;
  /** The lesson has changed since this result was made. */
  earlier: boolean;
  test: boolean;
}

function isDetail(detail: unknown): detail is MakeItDetail {
  if (typeof detail !== "object" || detail === null) return false;
  const d = detail as Partial<Record<keyof MakeItDetail, unknown>>;
  const numbers = [d.s, d.e, d.f, d.l, d.j].every((value) => typeof value === "number" && Number.isFinite(value));
  return (
    numbers &&
    (d.s as number) >= 0 &&
    (d.e as number) > (d.s as number) &&
    Array.isArray(d.x) &&
    d.x.every((option) => Number.isInteger(option) && option >= 0)
  );
}

/**
 * Reads a result made by this mechanic. Undefined when the result is for
 * another mechanic, for a lesson the site does not have, or is incomplete.
 */
export function readLoopResult(result: ResultEnvelope): LoopResult | undefined {
  const lesson = findLesson(result.a);
  if (lesson?.mechanic !== "make-it" || lesson.kind !== "loop" || !isDetail(result.d)) return undefined;
  const d = result.d;
  // Only a loop that passed was treated.
  const chosen = d.ok === 1 ? d.x : [];
  return {
    lesson,
    code: assignmentCode(lesson),
    complete: d.ok === 1,
    start: d.s / 1000,
    end: d.e / 1000,
    firstOffMs: d.f,
    lastOffMs: d.l,
    adjustments: d.j,
    checks: result.n,
    treatments: treatmentWords(lesson, chosen),
    chain: chainOf(lesson, chosen),
    over: d.ok === 1 && d.o === 1,
    earlier: result.c < lesson.contentVersion,
    test: d.dbg === 1,
  };
}

/** A result in one line, for the result page and the grading table. */
export function verdictWords(read: Pick<LoopResult, "complete">): string {
  return read.complete
    ? "Complete: the loop goes round in time"
    : "Not complete: the loop does not go round in time yet";
}

/** How far off a loop's length was, in words. */
export function offWords(offMs: number): string {
  const by = Math.abs(offMs);
  if (by < 1) return "Exactly in time";
  return `${by} ms too ${offMs > 0 ? "long" : "short"}`;
}
