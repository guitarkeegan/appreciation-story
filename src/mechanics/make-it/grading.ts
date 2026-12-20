/**
 * Grading "Make it" results: what one result says, as a row of a table.
 * Pure logic. What every mechanic shares is in src/foundation/grading.ts.
 */
import { CLOSING_COLUMNS, madeUtc, spreadsheetOf, type Flag, type Row, type RowBase } from "../../foundation/grading";
import type { ResultEnvelope } from "../../foundation/result-link";
import type { LoopResult } from "./result";

/** What a readable result says. */
export interface MakeRowScores extends RowBase {
  mechanic: "make-it";
  complete: boolean;
  /** How far off the loop's length was at the first check, the one score a student cannot improve by trying again. */
  firstOffMs: number;
  lastOffMs: number;
  adjustments: number;
  checks: number;
  /** The treatments used, and the other tracks if they were switched in. */
  treatments: string[];
}

export function makeItRow(encoded: string, result: ResultEnvelope, read: LoopResult): Row<MakeRowScores> {
  const flags: Flag[] = [];
  if (read.earlier) flags.push("earlier-version");
  if (read.test) flags.push("test");
  return {
    encoded,
    flags,
    scores: {
      mechanic: "make-it",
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

const OWN_COLUMNS = [
  "Name",
  "Complete",
  "First check: ms off",
  "Last check: ms off",
  "Adjustments",
  "Checks",
  "Treatments",
  "Made (UTC)",
] as const;

export const MAKE_COLUMNS = [...OWN_COLUMNS, ...CLOSING_COLUMNS] as const;

function isMakeIt(scores: RowBase | undefined): scores is MakeRowScores {
  return scores?.mechanic === "make-it";
}

/** The rows as tab-separated text. A row that is not a readable "Make it" result keeps only its flags and link. */
export function makeSpreadsheet(rows: readonly Row[], resultUrlFor: (encoded: string) => string): string {
  const cellsOf = (row: Row): (string | number)[] => {
    const s = row.scores;
    if (!isMakeIt(s)) return OWN_COLUMNS.map(() => "");
    return [
      s.name,
      s.complete ? "Yes" : "No",
      s.firstOffMs,
      s.lastOffMs,
      s.adjustments,
      s.checks,
      s.treatments.join("; "),
      madeUtc(s.madeAt),
    ];
  };
  return spreadsheetOf(OWN_COLUMNS, rows, cellsOf, resultUrlFor);
}
