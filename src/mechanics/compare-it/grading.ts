/**
 * Grading "Compare it" results: what one result says, as a row of a table.
 * Pure logic. What every mechanic shares is in src/foundation/grading.ts.
 */
import { CLOSING_COLUMNS, madeUtc, spreadsheetOf, type Flag, type Row, type RowBase } from "../../foundation/grading";
import type { ResultEnvelope } from "../../foundation/result-link";
import type { CompareResult } from "./result";

/** What a readable result says. */
export interface CompareRowScores extends RowBase {
  mechanic: "compare-it";
  complete: boolean;
  /** Rounds matched, of the rounds the lesson has. */
  matched: number;
  rounds: number;
  /** Tracks marked right at the first check of each round, the one score a student cannot improve by trying again. */
  firstRight: number;
  firstOf: number;
  checks: number;
}

export function compareItRow(encoded: string, result: ResultEnvelope, read: CompareResult): Row<CompareRowScores> {
  const flags: Flag[] = [];
  if (read.earlier) flags.push("earlier-version");
  if (read.test) flags.push("test");
  return {
    encoded,
    flags,
    scores: {
      mechanic: "compare-it",
      name: result.w ?? "",
      title: read.lesson.title,
      complete: read.complete,
      matched: read.matched,
      rounds: read.total,
      firstRight: read.firstRight,
      firstOf: read.firstOf,
      checks: read.checks,
      madeAt: result.t,
      assignmentCode: read.code,
      attemptCode: result.k,
    },
  };
}

const OWN_COLUMNS = [
  "Name",
  "Complete",
  "Rounds matched",
  "Rounds",
  "First checks: tracks right",
  "First checks: tracks",
  "Checks",
  "Made (UTC)",
] as const;

export const COMPARE_COLUMNS = [...OWN_COLUMNS, ...CLOSING_COLUMNS] as const;

function isCompareIt(scores: RowBase | undefined): scores is CompareRowScores {
  return scores?.mechanic === "compare-it";
}

/** The rows as tab-separated text. A row that is not a readable "Compare it" result keeps only its flags and link. */
export function compareSpreadsheet(rows: readonly Row[], resultUrlFor: (encoded: string) => string): string {
  const cellsOf = (row: Row): (string | number)[] => {
    const s = row.scores;
    if (!isCompareIt(s)) return OWN_COLUMNS.map(() => "");
    return [
      s.name,
      s.complete ? "Yes" : "No",
      s.matched,
      s.rounds,
      s.firstRight,
      s.firstOf,
      s.checks,
      madeUtc(s.madeAt),
    ];
  };
  return spreadsheetOf(OWN_COLUMNS, rows, cellsOf, resultUrlFor);
}
