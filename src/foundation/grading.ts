/**
 * Grading: the parts every mechanic shares. Finding results in pasted text,
 * the flags, and putting rows in order. Pure logic.
 *
 * These checks catch mistakes and casual edits. They cannot catch a result
 * forged by someone who has read this site's code, so nothing here may
 * describe a result as secure or verified.
 */
import type { Lesson } from "./lesson";
import { findEncodedResults } from "./result-link";

/** What can be wrong with a submitted result, most serious first. */
export const FLAGS = [
  "damaged",
  "edited",
  "unknown",
  "other-assignment",
  "duplicate",
  "earlier-version",
  "test",
] as const;
export type Flag = (typeof FLAGS)[number];

export const FLAG_WORDS: Record<Flag, string> = {
  damaged: "Link incomplete or damaged",
  // A link that lost its end in copying fails the same check as an edited one.
  edited: "Link changed since it was made, or cut short",
  unknown: "Lesson cannot be read",
  "other-assignment": "Different assignment code",
  duplicate: "Same attempt handed in more than once",
  "earlier-version": "Made with an earlier version of the lesson",
  test: "Test result",
};

/** What every readable result says, whatever its mechanic. */
export interface RowBase {
  /** The key of the mechanic that made the result. This file knows no mechanic by name. */
  mechanic: Lesson["mechanic"];
  name: string;
  title: string;
  /** When the result was made, in seconds since 1970 (UTC). */
  madeAt: number;
  assignmentCode: string;
  attemptCode: string;
}

export interface Row<Scores extends RowBase = RowBase> {
  /** The result as it sits in its link, after "r=". */
  encoded: string;
  flags: Flag[];
  /** Absent when the link or its lesson cannot be read. */
  scores?: Scores;
}

/** Links pasted from a web page may have had their "#" and "=" escaped. */
export function unescaped(text: string): string {
  return text.replace(/%23/gi, "#").replace(/%3D/gi, "=").replace(/&amp;/gi, "&");
}

/**
 * Every results link in a block of pasted text, in the order they appear.
 *
 * A link straight after an identical one is left out: pasted web-page source
 * holds each link twice, once as the address and once as its text. The same
 * link further apart is kept, and is then flagged as handed in more than once.
 */
export function findResults(text: string): string[] {
  return findEncodedResults(unescaped(text)).filter((encoded, index, all) => encoded !== all[index - 1]);
}

export type Assignment =
  /** Nothing was given, so results are listed without checking their code. */
  | { kind: "none" }
  | { kind: "code"; code: string }
  /** A results link was given where the lesson link belongs. */
  | { kind: "result" }
  | { kind: "unreadable" };

function inFlagOrder(flags: readonly Flag[]): Flag[] {
  return FLAGS.filter((flag) => flags.includes(flag));
}

/**
 * Adds the flags that need the whole set of rows, then puts the rows in
 * order: flagged rows first, the most serious first, then in order of name.
 */
export function flagAndSort<R extends Row>(rows: readonly R[], assignment: Assignment): R[] {
  const timesSeen = new Map<string, number>();
  for (const row of rows) {
    const attempt = row.scores?.attemptCode;
    if (attempt) timesSeen.set(attempt, (timesSeen.get(attempt) ?? 0) + 1);
  }
  for (const row of rows) {
    if (!row.scores) continue;
    const extra: Flag[] = [];
    if (assignment.kind === "code" && row.scores.assignmentCode !== assignment.code) extra.push("other-assignment");
    if ((timesSeen.get(row.scores.attemptCode) ?? 0) > 1) extra.push("duplicate");
    row.flags = inFlagOrder([...row.flags, ...extra]);
  }
  const worst = (row: Row) => (row.flags.length > 0 ? FLAGS.indexOf(row.flags[0]!) : FLAGS.length);
  return rows
    .map((row, index) => ({ row, index }))
    .sort(
      (a, b) =>
        worst(a.row) - worst(b.row) ||
        (a.row.scores?.name ?? "").localeCompare(b.row.scores?.name ?? "") ||
        a.index - b.index,
    )
    .map(({ row }) => row);
}

/** A cell must not break the table, or be run as a formula by a spreadsheet. */
function cell(value: string | number): string {
  const text = String(value).replace(/[\t\r\n]+/g, " ");
  return /^[=+\-@]/.test(text) && typeof value === "string" ? `'${text}` : text;
}

/** When a result was made, for a spreadsheet. A time no calendar holds can only come from a made-up result; it is left blank. */
export function madeUtc(seconds: number | undefined): string {
  const date = new Date((seconds ?? NaN) * 1000);
  return Number.isFinite(date.getTime()) ? date.toISOString().slice(0, 16).replace("T", " ") : "";
}

/** The last columns of every mechanic's spreadsheet. */
export const CLOSING_COLUMNS = ["Assignment code", "Attempt code", "Flags", "Result link"] as const;

/**
 * Rows as tab-separated text, which pastes into a spreadsheet as a table.
 * `cellsOf` gives a row's own cells, one for each of `columns`.
 */
export function spreadsheetOf(
  columns: readonly string[],
  rows: readonly Row[],
  cellsOf: (row: Row) => (string | number)[],
  resultUrlFor: (encoded: string) => string,
): string {
  const lines = rows.map((row) => {
    const flags = row.flags.map((flag) => FLAG_WORDS[flag]).join("; ");
    const closing = [row.scores?.assignmentCode ?? "", row.scores?.attemptCode ?? "", flags, resultUrlFor(row.encoded)];
    return [...cellsOf(row), ...closing].map(cell).join("\t");
  });
  return [[...columns, ...CLOSING_COLUMNS].join("\t"), ...lines].join("\n");
}
