/**
 * The registry: one entry for each mechanic. Adding a mechanic means adding
 * its folder, its entry here, and its lesson type in src/foundation/lesson.ts.
 * The activity, result and grade pages and the grading rows work from here
 * and name no mechanic. Teacher-made lessons are the exception: only "Feel it"
 * has them, so the pages and the grading code that read their links name it.
 *
 * The order of the entries is the order of the tables on the grading page.
 * It is also the order in which mechanics are asked to read a result. Each
 * reads only results made by itself, so the order matters only for a made-up
 * result that fits two mechanics, which the first of them reads.
 */
import type { Row, RowBase } from "../foundation/grading";
import type { Lesson } from "../foundation/lesson";
import type { ResultEnvelope } from "../foundation/result-link";
import { compareIt } from "./compare-it/entry";
import { feelIt } from "./feel-it/entry";
import { makeIt } from "./make-it/entry";
import { mapIt } from "./map-it/entry";
import { playIt } from "./play-it/entry";
import type { GradingTable, MechanicEntry, MechanicResults, Screen, ScreenOptions } from "./mechanic";

export type MechanicKey = Lesson["mechanic"];

/** The key ties each entry to its own lesson type. */
export const MECHANICS: { [Key in MechanicKey]: MechanicEntry<Extract<Lesson, { mechanic: Key }>> } = {
  "feel-it": feelIt,
  "map-it": mapIt,
  "play-it": playIt,
  "compare-it": compareIt,
  "make-it": makeIt,
};

/** Every mechanic's way of reading results, in the order of the entries. */
function resultReaders(): { key: MechanicKey; results: MechanicResults }[] {
  return (Object.keys(MECHANICS) as MechanicKey[]).map((key) => ({ key, results: MECHANICS[key].results }));
}

/** Loads the activity screen for a lesson. */
export async function loadScreen(lesson: Lesson, options: ScreenOptions): Promise<Screen> {
  // A lesson's mechanic is the key of the entry that takes that lesson's type.
  const entry = MECHANICS[lesson.mechanic] as MechanicEntry;
  const screen = await entry.screen();
  return () => screen(lesson, options);
}

/**
 * The grading row for a result, from the mechanic that made it. A result no
 * mechanic can read is flagged "unknown": its lesson is not on this site, or
 * the result is incomplete.
 */
export function rowOf(encoded: string, result: ResultEnvelope): Row {
  for (const { results } of resultReaders()) {
    const row = results.row(encoded, result);
    if (row) return row;
  }
  return { encoded, flags: ["unknown"] };
}

/** Loads the result page for a result. Nothing when no mechanic can read it. */
export function pageOf(result: ResultEnvelope): Promise<Screen> | undefined {
  for (const { results } of resultReaders()) {
    const page = results.page(result);
    if (page) return page;
  }
  return undefined;
}

/** The grading table of every mechanic, in the order the tables are shown. */
export function gradingTables(): { mechanic: MechanicKey; table: GradingTable }[] {
  return resultReaders().map(({ key, results }) => ({ mechanic: key, table: results.table }));
}

/** A row's own cells, from the table of the mechanic that made its result. */
export function cellsOf(scores: RowBase): string[] {
  return MECHANICS[scores.mechanic].results.table.cells(scores);
}
