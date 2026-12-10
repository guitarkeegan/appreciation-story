/**
 * Grading: checks many results at once against a teacher's assignment, for
 * every mechanic. Each result is read by the mechanic that made it. Pure
 * logic. Everything runs in the teacher's browser.
 */
import {
  flagAndSort,
  unescaped,
  type Assignment,
  type Row,
} from "../foundation/grading";
import { allLessons } from "../foundation/lesson";
import { assignmentCode } from "../foundation/lesson-link";
import { decodeResult, findEncodedResults, type ResultEnvelope } from "../foundation/result-link";
import { feelItRow, type RowScores } from "./feel-it/grading";
import { specCode, specFromLink } from "./feel-it/spec";
import type { FeelItDetail } from "./feel-it/summary";
import { mapItRow, type MapRowScores } from "./map-it/grading";
import { readMapResult } from "./map-it/result";

export type GradedRow = Row<RowScores | MapRowScores>;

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
  // The code of a lesson built into the site is worked out from all of its data.
  const builtIn = allLessons().find((lesson) => text.includes(`/${lesson.id}`));
  return builtIn ? { kind: "code", code: assignmentCode(builtIn) } : { kind: "unreadable" };
}

function readRow(encoded: string): GradedRow {
  const decoded = decodeResult(encoded);
  if (!decoded.ok) return { encoded, flags: [decoded.reason === "checksum" ? "edited" : "damaged"] };
  const map = readMapResult(decoded.result);
  if (map) return mapItRow(encoded, decoded.result, map);
  return feelItRow(encoded, decoded.result as ResultEnvelope<FeelItDetail>);
}

/**
 * One row per result, with what is wrong with each. Flagged rows come first,
 * the most serious first, then rows are in order of name.
 */
export function gradeResults(encodedResults: readonly string[], assignment: Assignment): GradedRow[] {
  return flagAndSort(encodedResults.map(readRow), assignment);
}
