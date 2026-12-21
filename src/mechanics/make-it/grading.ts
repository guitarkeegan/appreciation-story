/**
 * Grading "Make it" results: what one result says, as a row of a table.
 * Pure logic. What every mechanic shares is in src/foundation/grading.ts.
 *
 * "Make it" has more than one kind of lesson, and each kind makes its own
 * kind of result. They share one table: a result's own kind fills the columns
 * that are its own and leaves the others empty.
 */
import { CLOSING_COLUMNS, madeUtc, spreadsheetOf, type Flag, type Row, type RowBase } from "../../foundation/grading";
import type { ResultEnvelope } from "../../foundation/result-link";
import type { BouncePath } from "./bouncing";
import { bounceVerdictWords, pathWords, questionWords, type BounceResult } from "./bounce-result";
import { offWords, verdictWords, type LoopResult } from "./result";

interface MakeRowBase extends RowBase {
  mechanic: "make-it";
  complete: boolean;
}

/** What a readable tape loop says. */
export interface LoopRowScores extends MakeRowBase {
  kind: "loop";
  /** How far off the loop's length was at the first check, the one score a student cannot improve by trying again. */
  firstOffMs: number;
  lastOffMs: number;
  adjustments: number;
  checks: number;
  /** The treatments used, and the other tracks if they were switched in. */
  treatments: string[];
}

/** What a readable bounce says. */
export interface BounceRowScores extends MakeRowBase {
  kind: "bounce";
  path?: BouncePath;
  /** Whether the multiple-choice question was right the first time. Absent until it is answered. */
  firstRight?: boolean;
  tries: number;
  overdubs: string[];
  written: string;
}

export type MakeRowScores = LoopRowScores | BounceRowScores;

function flagsOf(read: { earlier: boolean; test: boolean }): Flag[] {
  const flags: Flag[] = [];
  if (read.earlier) flags.push("earlier-version");
  if (read.test) flags.push("test");
  return flags;
}

export function loopRow(encoded: string, result: ResultEnvelope, read: LoopResult): Row<LoopRowScores> {
  return {
    encoded,
    flags: flagsOf(read),
    scores: {
      mechanic: "make-it",
      kind: "loop",
      name: result.w ?? "",
      title: read.lesson.title,
      complete: read.complete,
      firstOffMs: read.firstOffMs,
      lastOffMs: read.lastOffMs,
      adjustments: read.adjustments,
      checks: read.checks,
      treatments: read.over && read.lesson.over ? [...read.treatments, read.lesson.over.name] : read.treatments,
      madeAt: result.t,
      assignmentCode: read.code,
      attemptCode: result.k,
    },
  };
}

export function bounceRow(encoded: string, result: ResultEnvelope, read: BounceResult): Row<BounceRowScores> {
  return {
    encoded,
    flags: flagsOf(read),
    scores: {
      mechanic: "make-it",
      kind: "bounce",
      name: result.w ?? "",
      title: read.lesson.title,
      complete: read.complete,
      path: read.path,
      firstRight: read.firstRight,
      tries: read.tries,
      overdubs: read.overdubs,
      written: read.written,
      madeAt: result.t,
      assignmentCode: read.code,
      attemptCode: result.k,
    },
  };
}

/** The headings of the table on the grading page, after "Name". They fit every kind. */
export const MAKE_HEADINGS = ["Result", "Scored part", "How they got there", "What they made"];

/** One cell for each of those headings. */
export function makeCells(s: MakeRowScores): string[] {
  if (s.kind === "loop") {
    return [
      verdictWords(s),
      `First check: ${offWords(s.firstOffMs).toLowerCase()}`,
      `${s.adjustments} adjustments, ${s.checks} checks`,
      s.treatments.join("; ") || "A plain loop",
    ];
  }
  return [
    bounceVerdictWords(s),
    `Question: ${questionWords(s).toLowerCase()}`,
    pathWords(s.path),
    [...s.overdubs, s.written ? `“${s.written}”` : ""].filter(Boolean).join("; "),
  ];
}

const OWN_COLUMNS = [
  "Name",
  "Kind",
  "Complete",
  "Loop: first check, ms off",
  "Loop: last check, ms off",
  "Loop: adjustments",
  "Loop: checks",
  "Loop: treatments",
  "Bounce: path",
  "Bounce: question right first time",
  "Bounce: answers given",
  "Bounce: new parts",
  "Bounce: written answer",
  "Made (UTC)",
] as const;

export const MAKE_COLUMNS = [...OWN_COLUMNS, ...CLOSING_COLUMNS] as const;

function isMakeIt(scores: RowBase | undefined): scores is MakeRowScores {
  return scores?.mechanic === "make-it";
}

const LOOP_BLANKS = ["", "", "", "", ""];
const BOUNCE_BLANKS = ["", "", "", "", ""];

function yesNo(value: boolean | undefined): string {
  if (value === undefined) return "";
  return value ? "Yes" : "No";
}

/** The rows as tab-separated text. A row that is not a readable "Make it" result keeps only its flags and link. */
export function makeSpreadsheet(rows: readonly Row[], resultUrlFor: (encoded: string) => string): string {
  const cellsOf = (row: Row): (string | number)[] => {
    const s = row.scores;
    if (!isMakeIt(s)) return OWN_COLUMNS.map(() => "");
    const opening = [s.name, s.kind === "loop" ? "Tape loop" : "Bounce", yesNo(s.complete)];
    const own =
      s.kind === "loop"
        ? [s.firstOffMs, s.lastOffMs, s.adjustments, s.checks, s.treatments.join("; "), ...BOUNCE_BLANKS]
        : [...LOOP_BLANKS, pathWords(s.path), yesNo(s.firstRight), s.tries, s.overdubs.join("; "), s.written];
    return [...opening, ...own, madeUtc(s.madeAt)];
  };
  return spreadsheetOf(OWN_COLUMNS, rows, cellsOf, resultUrlFor);
}
