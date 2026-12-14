/**
 * Grading "Orchestra night" results: what one result says, as a row of a
 * table. Pure logic. What every mechanic shares is in src/foundation/grading.ts.
 */
import { CLOSING_COLUMNS, madeUtc, spreadsheetOf, type Flag, type Row, type RowBase } from "../../foundation/grading";
import type { ResultEnvelope } from "../../foundation/result-link";
import type { PlayResult } from "./result";

/** What a readable result says. */
export interface PlayRowScores extends RowBase {
  mechanic: "play-it";
  /** Both takes are present: a free take and a climb. */
  complete: boolean;
  /** Climbs started, including ruined ones. */
  takes: number;
  /** The climb ended a little short of the top. */
  short: boolean;
  /** The name the student gave their instrument. */
  instrument: string;
}

export function playItRow(encoded: string, result: ResultEnvelope, read: PlayResult): Row<PlayRowScores> {
  const flags: Flag[] = [];
  if (read.earlier) flags.push("earlier-version");
  if (read.test) flags.push("test");
  return {
    encoded,
    flags,
    scores: {
      mechanic: "play-it",
      name: result.w ?? "",
      title: read.lesson.title,
      complete: read.complete,
      takes: read.takes,
      short: read.short,
      instrument: read.instrument.n,
      madeAt: result.t,
      assignmentCode: read.code,
      attemptCode: result.k,
    },
  };
}

/** Where a climb ended, in the words the table and the spreadsheet use. */
export function climbEndWords(scores: Pick<PlayRowScores, "complete" | "short">): string {
  if (!scores.complete) return "";
  return scores.short ? "A little short of the top" : "At the top";
}

const OWN_COLUMNS = ["Name", "Both takes", "Climb takes", "Climb ended", "Instrument", "Made (UTC)"] as const;

export const PLAY_COLUMNS = [...OWN_COLUMNS, ...CLOSING_COLUMNS] as const;

function isPlayIt(scores: RowBase | undefined): scores is PlayRowScores {
  return scores?.mechanic === "play-it";
}

/** The rows as tab-separated text. A row that is not a readable "Play it" result keeps only its flags and link. */
export function playSpreadsheet(rows: readonly Row[], resultUrlFor: (encoded: string) => string): string {
  const cellsOf = (row: Row): (string | number)[] => {
    const s = row.scores;
    if (!isPlayIt(s)) return OWN_COLUMNS.map(() => "");
    return [s.name, s.complete ? "Yes" : "No", s.takes, climbEndWords(s), s.instrument, madeUtc(s.madeAt)];
  };
  return spreadsheetOf(OWN_COLUMNS, rows, cellsOf, resultUrlFor);
}
