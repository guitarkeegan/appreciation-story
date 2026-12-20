/**
 * A matched mix as it travels in a results link, and how it is read back.
 *
 * The link keeps what the student was told at the first check of each round:
 * how far off each track was and the mark it got. The result page shows those
 * marks and never marks the mix again, so a changed target or tolerance does
 * not change what a student was told. Short keys keep the link short.
 */
import { findLesson, type CompareItLesson } from "../../foundation/lesson";
import { assignmentCode } from "../../foundation/lesson-link";
import { round1, type ResultEnvelope } from "../../foundation/result-link";
import { lockedOf, totalChecks, type MixProgress } from "./matching";

/** One round that has been checked at least once. */
export interface RoundDetail {
  /** How far off each track was at the first check, in decibels, in fader order. Above 0 is too loud. */
  f: number[];
  /** The mark each of those got: one character per track, "1" for right. */
  fm: string;
  /** Checks made in this round. */
  n: number;
  /** The round was matched: 1 or 0. */
  ok: 0 | 1;
}

export interface CompareItDetail {
  /** The rounds checked so far, in order. */
  r: RoundDetail[];
  /** Present for a result made in debug mode. */
  dbg?: 1;
}

/** Undefined until there is a check to hand in and a name to put on it. */
export function toEnvelope(
  lesson: CompareItLesson,
  progress: MixProgress,
  debug: boolean,
  name: string,
): ResultEnvelope<CompareItDetail> | undefined {
  const checked = progress.rounds.filter((round) => round.first);
  if (checked.length === 0 || !progress.t || !name) return undefined;
  return {
    a: lesson.id,
    // The version the first check was marked under, which may be older than the lesson is now.
    c: progress.version ?? lesson.contentVersion,
    t: progress.t,
    k: progress.code,
    n: totalChecks(progress),
    w: name,
    d: {
      r: checked.map((round) => ({
        f: round.first!.errors.map(round1),
        fm: round.first!.marks.map((mark) => (mark ? "1" : "0")).join(""),
        n: round.checks,
        ok: round.complete ? 1 : 0,
      })),
      ...(debug ? { dbg: 1 as const } : {}),
    },
  };
}

/** One track as it stood at the first check of a round. */
export interface FirstCheckLine {
  /** The fader's name, or its number if the lesson no longer has that fader. */
  track: string;
  /** Decibels from the target, measured against the other tracks. Above 0 is too loud. */
  offDb: number;
  right: boolean;
  /** The student could not move this fader: it sat on the target, and is not counted. */
  locked: boolean;
}

export interface RoundResult {
  first: FirstCheckLine[];
  checks: number;
  matched: boolean;
}

export interface CompareResult {
  lesson: CompareItLesson;
  /** The assignment code of the lesson as it is now: all of its data. */
  code: string;
  /** The rounds the lesson has now. */
  total: number;
  matched: number;
  complete: boolean;
  checks: number;
  /** Tracks marked right at a first check, over every round checked. Only the faders the student could move. */
  firstRight: number;
  /** Tracks marked at a first check, counted the same way. */
  firstOf: number;
  rounds: RoundResult[];
  /** The lesson has changed since this result was made. */
  earlier: boolean;
  test: boolean;
}

function isRound(round: unknown): round is RoundDetail {
  if (typeof round !== "object" || round === null) return false;
  const r = round as Partial<Record<keyof RoundDetail, unknown>>;
  return (
    Array.isArray(r.f) &&
    r.f.length > 0 &&
    r.f.every((error) => typeof error === "number") &&
    typeof r.fm === "string" &&
    /^[01]+$/.test(r.fm) &&
    r.fm.length === r.f.length &&
    typeof r.n === "number"
  );
}

function isDetail(detail: unknown): detail is CompareItDetail {
  if (typeof detail !== "object" || detail === null) return false;
  const rounds = (detail as { r?: unknown }).r;
  return Array.isArray(rounds) && rounds.length > 0 && rounds.every(isRound);
}

/**
 * Reads a result made by this mechanic. Undefined when the result is for
 * another mechanic, for a lesson the site does not have, or is incomplete.
 */
export function readCompareResult(result: ResultEnvelope): CompareResult | undefined {
  const lesson = findLesson(result.a);
  if (lesson?.mechanic !== "compare-it" || !isDetail(result.d)) return undefined;
  const rounds = result.d.r.map((round, at) => ({
    first: round.f.map((offDb, index) => ({
      track: lesson.tracks[index]?.name ?? `Track ${index + 1}`,
      offDb,
      right: round.fm[index] === "1",
      locked: lockedOf(lesson, at)[index] === true,
    })),
    checks: round.n,
    matched: round.ok === 1,
  }));
  const lines = rounds.flatMap((round) => round.first).filter((line) => !line.locked);
  const matched = rounds.filter((round) => round.matched).length;
  return {
    lesson,
    code: assignmentCode(lesson),
    total: lesson.rounds.length,
    matched,
    complete: matched >= lesson.rounds.length,
    checks: result.n,
    firstRight: lines.filter((line) => line.right).length,
    firstOf: lines.length,
    rounds,
    earlier: result.c < lesson.contentVersion,
    test: result.d.dbg === 1,
  };
}

/** A result in one line, for the result page and the grading table. */
export function verdictWords(read: Pick<CompareResult, "complete" | "matched" | "total">): string {
  return read.complete
    ? "Complete: every round matched"
    : `Not complete: ${read.matched} of ${read.total} rounds matched`;
}

/** How far off a track was, in words. */
export function offWords(line: Pick<FirstCheckLine, "offDb">): string {
  const by = Math.abs(line.offDb);
  if (by < 0.05) return "On the target";
  return `${line.offDb > 0 ? "Too loud" : "Too quiet"} by ${by.toFixed(1)} dB`;
}
