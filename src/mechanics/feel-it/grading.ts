/**
 * Grading "Feel it" results: what one result says, as a row of a table.
 * Pure logic. What every mechanic shares is in src/foundation/grading.ts.
 */
import { CLOSING_COLUMNS, madeUtc, spreadsheetOf, type Row, type RowBase } from "../../foundation/grading";
import type { ResultEnvelope } from "../../foundation/result-link";
import { lessonOfResult, targetOfResult } from "./result-lesson";
import type { FeelItDetail } from "./summary";

/** What a readable result says. */
export interface RowScores extends RowBase {
  mechanic: "feel-it";
  passed: boolean;
  /** Average tempo of the best take, beats per minute. */
  bpm: number;
  targetBpm: number;
  /** Tap-to-tap variation of the best take, percent. */
  steadinessPct: number;
  steadinessLabel: string;
  takes: number;
}

/** The row for a "Feel it" result. Flagged "unknown" when its lesson cannot be read. */
export function feelItRow(encoded: string, result: ResultEnvelope<FeelItDetail>): Row<RowScores> {
  const from = lessonOfResult(result);
  if (!from) return { encoded, flags: ["unknown"] };
  const best = result.d.best;
  const bands = from.lesson.scores.steadiness.bands;
  return {
    encoded,
    flags: result.d.dbg ? ["test"] : [],
    scores: {
      mechanic: "feel-it",
      name: result.w ?? "",
      title: from.lesson.title,
      passed: best.p === 1,
      bpm: best.b,
      targetBpm: targetOfResult(result, from).bpm,
      steadinessPct: best.s,
      steadinessLabel: bands.find((band) => band.key === best.sk)?.label ?? best.sk,
      takes: result.n,
      madeAt: result.t,
      assignmentCode: from.code,
      attemptCode: result.k,
    },
  };
}

const OWN_COLUMNS = [
  "Name",
  "Passed",
  "Tempo",
  "Target tempo",
  "Steadiness",
  "Steadiness %",
  "Takes",
  "Made (UTC)",
] as const;

export const COLUMNS = [...OWN_COLUMNS, ...CLOSING_COLUMNS] as const;

function isFeelIt(scores: RowBase | undefined): scores is RowScores {
  return scores?.mechanic === "feel-it";
}

/** The rows as tab-separated text. A row that is not a readable "Feel it" result keeps only its flags and link. */
export function toSpreadsheet(rows: readonly Row[], resultUrlFor: (encoded: string) => string): string {
  const cellsOf = (row: Row): (string | number)[] => {
    const s = row.scores;
    if (!isFeelIt(s)) return OWN_COLUMNS.map(() => "");
    return [
      s.name,
      s.passed ? "Yes" : "No",
      s.bpm,
      s.targetBpm,
      s.steadinessLabel,
      s.steadinessPct,
      s.takes,
      madeUtc(s.madeAt),
    ];
  };
  return spreadsheetOf(OWN_COLUMNS, rows, cellsOf, resultUrlFor);
}
