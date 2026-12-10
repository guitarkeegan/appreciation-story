/**
 * A map as it travels in a results link, and how it is read back.
 *
 * The link keeps what the student saw on the first check: the label chosen
 * for each section and whether it was marked right. The result page shows
 * those marks and never marks the labels again, so correcting an answer key
 * later does not change what a student was told. Short keys keep the link short.
 */
import { findLesson, type MapItLesson, type MapPiece } from "../../foundation/lesson";
import { assignmentCode } from "../../foundation/lesson-link";
import type { ResultEnvelope } from "../../foundation/result-link";
import { firstRight, labelsFor, sectionsOf, type PieceProgress } from "./checking";

export interface MapItDetail {
  /** ID of the piece that was mapped. */
  p: string;
  /** The label chosen for each section on the first check. */
  f: string[];
  /** The mark each of those got: one character per section, "1" for right. */
  fm: string;
  /** How many sections were right at the latest check. */
  r: number;
  /** The most sections right at any one check. */
  b: number;
  /** Every section was right at the last check: 1 or 0. */
  done: 0 | 1;
  /** Present for a result made in debug mode. */
  dbg?: 1;
}

/** Undefined until there is a check to hand in and a name to put on it. */
export function toEnvelope(
  lesson: MapItLesson,
  piece: MapPiece,
  progress: PieceProgress,
  debug: boolean,
  name: string,
): ResultEnvelope<MapItDetail> | undefined {
  if (!progress.first || !progress.t || !name) return undefined;
  return {
    a: lesson.id,
    // The version the first check was marked under, which may be older than the lesson is now.
    c: progress.version ?? lesson.contentVersion,
    t: progress.t,
    k: progress.code,
    n: progress.checks,
    w: name,
    d: {
      p: piece.id,
      f: progress.first.choices,
      fm: progress.first.marks.map((mark) => (mark ? "1" : "0")).join(""),
      r: progress.last ?? 0,
      b: progress.best,
      done: progress.complete ? 1 : 0,
      ...(debug ? { dbg: 1 as const } : {}),
    },
  };
}

/** One section as the student labelled it on the first check. */
export interface FirstCheckLine {
  /** The label's name, or its ID if the lesson no longer has that label. */
  label: string;
  right: boolean;
  /** Where the section starts. Absent when the key no longer has this many sections. */
  startSec?: number;
}

export interface MapResult {
  lesson: MapItLesson;
  /** The assignment code of the lesson as it is now: all of its data. */
  code: string;
  /** The piece's title, or its ID if the lesson no longer has that piece. */
  piece: string;
  total: number;
  firstRight: number;
  /** Sections right at the latest check, which is what the student saw when they copied the link. */
  last: number;
  best: number;
  complete: boolean;
  checks: number;
  first: FirstCheckLine[];
  /** The lesson has changed since this result was made. */
  earlier: boolean;
  test: boolean;
}

function isDetail(detail: unknown): detail is MapItDetail {
  if (typeof detail !== "object" || detail === null) return false;
  const d = detail as Partial<Record<keyof MapItDetail, unknown>>;
  return (
    typeof d.p === "string" &&
    Array.isArray(d.f) &&
    d.f.length > 0 &&
    d.f.every((label) => typeof label === "string") &&
    typeof d.fm === "string" &&
    /^[01]+$/.test(d.fm) &&
    d.fm.length === d.f.length &&
    typeof d.r === "number" &&
    typeof d.b === "number"
  );
}

/** The assignment code of a lesson built into the site. */
export function mapCode(lesson: MapItLesson): string {
  return assignmentCode(lesson);
}

/**
 * Reads a result made by this mechanic. Undefined when the result is for
 * another mechanic, for a lesson the site does not have, or is incomplete.
 */
export function readMapResult(result: ResultEnvelope): MapResult | undefined {
  const lesson = findLesson(result.a);
  if (lesson?.mechanic !== "map-it" || !isDetail(result.d)) return undefined;
  const detail = result.d;
  const piece = lesson.pieces.find((candidate) => candidate.id === detail.p);
  const labels = piece ? labelsFor(lesson, piece) : lesson.labels;
  const sections = piece ? sectionsOf(piece) : [];
  const sameShape = sections.length === detail.f.length;
  const marks = Array.from(detail.fm, (mark) => mark === "1");
  return {
    lesson,
    code: mapCode(lesson),
    piece: piece?.title ?? detail.p,
    total: detail.f.length,
    firstRight: firstRight({ first: { choices: detail.f, marks } }) ?? 0,
    last: detail.r,
    best: detail.b,
    complete: detail.done === 1,
    checks: result.n,
    first: detail.f.map((id, index) => ({
      label: labels.find((label) => label.id === id)?.name ?? id,
      right: marks[index] === true,
      ...(sameShape ? { startSec: sections[index]!.startSec } : {}),
    })),
    earlier: result.c < lesson.contentVersion,
    test: detail.dbg === 1,
  };
}

/** A result in one line, for the result page and the grading table. */
export function verdictWords(read: Pick<MapResult, "complete" | "last" | "total">): string {
  return read.complete ? "Complete: every section right" : `Not complete: ${read.last} of ${read.total} right`;
}
