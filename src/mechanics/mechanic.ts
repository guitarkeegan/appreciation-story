/**
 * What a mechanic gives the rest of the site: one entry, listed in
 * registry.ts. The pages and the grading logic work from entries and never
 * name a mechanic.
 *
 * An entry must stay pure to import, because the grading logic and its tests
 * read it. Anything that draws a screen is loaded only when it is shown, so a
 * page ships only the mechanic it shows.
 */
import type { JSX } from "@solidjs/web";
import type { Row, RowBase } from "../foundation/grading";
import type { Lesson } from "../foundation/lesson";
import type { ResultEnvelope } from "../foundation/result-link";

export interface ScreenOptions {
  /** "debug" is the instructor tuning or checking a lesson. Its results are marked as test results. */
  mode: "student" | "debug";
  /** Address of the site's home, used to build result links. */
  siteRoot: string;
}

/** Something to draw, called once the page is ready to draw it. */
export type Screen = () => JSX.Element;

/** What differs between one mechanic's grading table and another's. */
export interface GradingTable {
  caption: string;
  /** The headings between "Name" and "Made". */
  headings: string[];
  /** One cell for each heading. Only ever given this mechanic's own rows. */
  cells: (scores: RowBase) => string[];
  /** The rows as text that pastes into a spreadsheet. */
  toSpreadsheet: (rows: readonly Row[], resultUrlFor: (encoded: string) => string) => string;
  note: string;
}

export interface MechanicResults {
  /** The grading row for a result this mechanic made. Nothing for a result it cannot read. */
  row: (encoded: string, result: ResultEnvelope) => Row | undefined;
  /** Loads the result page for a result this mechanic made. Nothing for a result it cannot read. */
  page: (result: ResultEnvelope) => Promise<Screen> | undefined;
  table: GradingTable;
}

export interface MechanicEntry<L extends Lesson = Lesson> {
  /** Loads the activity screen. */
  screen: () => Promise<(lesson: L, options: ScreenOptions) => JSX.Element>;
  /** Absent until the mechanic has results to read. Make it required once "Play it" has its grading table, in issue #34. */
  results?: MechanicResults;
}
