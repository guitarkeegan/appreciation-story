/**
 * Grading: checks many results at once against a teacher's assignment.
 * Pure logic. Everything runs in the teacher's browser.
 *
 * These checks catch mistakes and casual edits. They cannot catch a result
 * forged by someone who has read this site's code, so nothing here may
 * describe a result as secure or verified.
 */
import { allLessons } from "../../foundation/lesson";
import { decodeResult, findEncodedResults } from "../../foundation/result-link";
import { builtInCode, lessonOfResult, targetOfResult } from "./result-lesson";
import { specCode, specFromLink } from "./spec";
import type { FeelItDetail } from "./summary";

/** What can be wrong with a submitted result, most serious first. */
export const FLAGS = ["damaged", "edited", "unknown", "other-assignment", "duplicate", "test"] as const;
export type Flag = (typeof FLAGS)[number];

export const FLAG_WORDS: Record<Flag, string> = {
  damaged: "Link incomplete or damaged",
  // A link that lost its end in copying fails the same check as an edited one.
  edited: "Link changed since it was made, or cut short",
  unknown: "Lesson cannot be read",
  "other-assignment": "Different assignment code",
  duplicate: "Same attempt handed in more than once",
  test: "Test result",
};

/** What a readable result says. Absent when the link or its lesson cannot be read. */
export interface RowScores {
  name: string;
  title: string;
  passed: boolean;
  /** Average tempo of the best take, beats per minute. */
  bpm: number;
  targetBpm: number;
  /** Tap-to-tap variation of the best take, percent. */
  steadinessPct: number;
  steadinessLabel: string;
  takes: number;
  /** When the result was made, in seconds since 1970 (UTC). */
  madeAt: number;
  assignmentCode: string;
  attemptCode: string;
}

export interface Row {
  /** The result as it sits in its link, after "r=". */
  encoded: string;
  flags: Flag[];
  scores?: RowScores;
}

/** Links pasted from a web page may have had their "#" and "=" escaped. */
function unescaped(text: string): string {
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

const CODE_ALONE = /^([2-9A-HJ-NP-Z]{4})[\s-]*([2-9A-HJ-NP-Z]{4})$/i;
const LESSON_IN_TEXT = /[#?&]l=([A-Za-z0-9_.-]+)/;
/** Brackets, quotes and full stops that came along with what was pasted. */
const AROUND = /^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g;

/**
 * Reads what a teacher gave to say which assignment they are grading: an
 * assignment code, a student or setup link, or the address of a lesson built
 * into the site.
 */
export function readAssignment(given: string): Assignment {
  const text = unescaped(given).replace(AROUND, "");
  if (text === "") return { kind: "none" };
  const code = CODE_ALONE.exec(text);
  if (code) return { kind: "code", code: `${code[1]}-${code[2]}`.toUpperCase() };
  const inLink = LESSON_IN_TEXT.exec(text)?.[1]?.replace(/[._-]+$/, "");
  const linked = specFromLink(inLink ?? null);
  if (linked.ok) return { kind: "code", code: specCode(linked.spec) };
  if (findEncodedResults(text).length > 0) return { kind: "result" };
  const builtIn = allLessons().find((lesson) => text.includes(`/${lesson.id}`));
  return builtIn ? { kind: "code", code: builtInCode(builtIn) } : { kind: "unreadable" };
}

function readRow(encoded: string): Row {
  const decoded = decodeResult<FeelItDetail>(encoded);
  if (!decoded.ok) return { encoded, flags: [decoded.reason === "checksum" ? "edited" : "damaged"] };
  const { result } = decoded;
  const from = lessonOfResult(result);
  if (!from) return { encoded, flags: ["unknown"] };
  const best = result.d.best;
  const bands = from.lesson.scores.steadiness.bands;
  return {
    encoded,
    flags: result.d.dbg ? ["test"] : [],
    scores: {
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

function inFlagOrder(flags: readonly Flag[]): Flag[] {
  return FLAGS.filter((flag) => flags.includes(flag));
}

/**
 * One row per result, with what is wrong with each. Flagged rows come first,
 * the most serious first, then rows are in order of name.
 */
export function gradeResults(encodedResults: readonly string[], assignment: Assignment): Row[] {
  const rows = encodedResults.map(readRow);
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

export const COLUMNS = [
  "Name",
  "Passed",
  "Tempo",
  "Target tempo",
  "Steadiness",
  "Steadiness %",
  "Takes",
  "Made (UTC)",
  "Assignment code",
  "Attempt code",
  "Flags",
  "Result link",
] as const;

/** A cell must not break the table, or be run as a formula by a spreadsheet. */
function cell(value: string | number): string {
  const text = String(value).replace(/[\t\r\n]+/g, " ");
  return /^[=+\-@]/.test(text) && typeof value === "string" ? `'${text}` : text;
}

/** The rows as tab-separated text, which pastes into a spreadsheet as a table. */
export function toSpreadsheet(rows: readonly Row[], resultUrlFor: (encoded: string) => string): string {
  const lines = rows.map((row) => {
    const s = row.scores;
    const flags = row.flags.map((flag) => FLAG_WORDS[flag]).join("; ");
    // A time no calendar holds can only come from a made-up result; it is left blank.
    const date = new Date((s?.madeAt ?? NaN) * 1000);
    const made = Number.isFinite(date.getTime()) ? date.toISOString().slice(0, 16).replace("T", " ") : "";
    const cells: (string | number)[] = s
      ? [s.name, s.passed ? "Yes" : "No", s.bpm, s.targetBpm, s.steadinessLabel, s.steadinessPct, s.takes, made]
      : ["", "", "", "", "", "", "", ""];
    return [...cells, s?.assignmentCode ?? "", s?.attemptCode ?? "", flags, resultUrlFor(row.encoded)].map(cell).join("\t");
  });
  return [COLUMNS.join("\t"), ...lines].join("\n");
}
