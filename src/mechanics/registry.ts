/**
 * The registry: one entry for each mechanic. Adding a mechanic means adding
 * its folder, its entry here, and its lesson type in src/foundation/lesson.ts.
 * Nothing else names a mechanic.
 *
 * The order of the entries is the order of the tables on the grading page.
 * It does not decide which mechanic reads a result: each reads only its own.
 */
import type { Row } from "../foundation/grading";
import type { Lesson } from "../foundation/lesson";
import type { ResultEnvelope } from "../foundation/result-link";
import { feelIt } from "./feel-it/entry";
import { mapIt } from "./map-it/entry";
import { playIt } from "./play-it/entry";
import type { GradingTable, MechanicEntry, MechanicResults, Screen, ScreenOptions } from "./mechanic";

export type MechanicKey = Lesson["mechanic"];

/** The key ties each entry to its own lesson type. */
export const MECHANICS: { [Key in MechanicKey]: MechanicEntry<Extract<Lesson, { mechanic: Key }>> } = {
  "feel-it": feelIt,
  "map-it": mapIt,
  "play-it": playIt,
};

/** The mechanics that have results to read. */
function resultReaders(): { key: MechanicKey; results: MechanicResults }[] {
  return (Object.keys(MECHANICS) as MechanicKey[]).flatMap((key) => {
    const results = MECHANICS[key].results;
    return results ? [{ key, results }] : [];
  });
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

/** The mechanics that have grading tables, in the order their tables are shown. */
export function gradedMechanics(): MechanicKey[] {
  return resultReaders().map(({ key }) => key);
}

/** The grading table of the mechanic a row says it came from. */
export function tableOf(mechanic: string): GradingTable | undefined {
  return resultReaders().find(({ key }) => key === mechanic)?.results.table;
}
