/**
 * Grading "Map it" results: what one result says, as a row of a table.
 * Pure logic. What every mechanic shares is in src/foundation/grading.ts.
 */
import { CLOSING_COLUMNS, madeUtc, spreadsheetOf, type Flag, type Row, type RowBase } from "../../foundation/grading";
import type { ResultEnvelope } from "../../foundation/result-link";
import type { MapResult } from "./result";

/** What a readable result says. */
export interface MapRowScores extends RowBase {
  mechanic: "map-it";
  complete: boolean;
  /** Sections right on the first check, the one score a student cannot improve by trying again. */
  firstRight: number;
  /** Sections right at the latest check. */
  last: number;
  best: number;
  total: number;
  checks: number;
  /** The title of the piece that was mapped. */
  piece: string;
}

export function mapItRow(encoded: string, result: ResultEnvelope, read: MapResult): Row<MapRowScores> {
  const flags: Flag[] = [];
  if (read.earlier) flags.push("earlier-version");
  if (read.test) flags.push("test");
  return {
    encoded,
    flags,
    scores: {
      mechanic: "map-it",
      name: result.w ?? "",
      title: read.lesson.title,
      complete: read.complete,
      firstRight: read.firstRight,
      last: read.last,
      best: read.best,
      total: read.total,
      checks: read.checks,
      piece: read.piece,
      madeAt: result.t,
      assignmentCode: read.code,
      attemptCode: result.k,
    },
  };
}

const OWN_COLUMNS = [
  "Name",
  "Complete",
  "First check",
  "Best check",
  "Sections",
  "Checks",
  "Piece",
  "Made (UTC)",
] as const;

export const MAP_COLUMNS = [...OWN_COLUMNS, ...CLOSING_COLUMNS] as const;

function isMapIt(scores: RowBase | undefined): scores is MapRowScores {
  return scores?.mechanic === "map-it";
}

/** The rows as tab-separated text. A row that is not a readable "Map it" result keeps only its flags and link. */
export function mapSpreadsheet(rows: readonly Row[], resultUrlFor: (encoded: string) => string): string {
  const cellsOf = (row: Row): (string | number)[] => {
    const s = row.scores;
    if (!isMapIt(s)) return OWN_COLUMNS.map(() => "");
    return [s.name, s.complete ? "Yes" : "No", s.firstRight, s.best, s.total, s.checks, s.piece, madeUtc(s.madeAt)];
  };
  return spreadsheetOf(OWN_COLUMNS, rows, cellsOf, resultUrlFor);
}
