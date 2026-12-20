/** What "Make it" gives the rest of the site. See src/mechanics/mechanic.ts. */
import type { RowBase } from "../../foundation/grading";
import type { MakeItLesson } from "../../foundation/lesson";
import type { MechanicEntry } from "../mechanic";
import { makeItRow, makeSpreadsheet, type MakeRowScores } from "./grading";
import { offWords, readLoopResult, verdictWords } from "./result";

function cells(scores: RowBase): string[] {
  const s = scores as MakeRowScores;
  return [
    verdictWords(s),
    offWords(s.firstOffMs),
    String(s.adjustments),
    String(s.checks),
    s.treatments.join("; ") || "None",
  ];
}

export const makeIt: MechanicEntry<MakeItLesson> = {
  screen: async () => (await import("./CutLoop")).CutLoop,
  results: {
    row: (encoded, result) => {
      const read = readLoopResult(result);
      return read ? makeItRow(encoded, result, read) : undefined;
    },
    page: (result) => {
      const read = readLoopResult(result);
      if (!read) return undefined;
      return import("./ResultPage").then(
        ({ MakeItResult }) =>
          () =>
            MakeItResult({ result, read }),
      );
    },
    table: {
      caption: "Tape loop results, flagged ones first",
      headings: ["Result", "First check", "Adjustments", "Checks", "Treatments"],
      cells,
      toSpreadsheet: makeSpreadsheet,
      note: "The first check is how far the loop's length was from a whole number of bars the first time the student checked it, before being told anything. A student can move the ends and check as often as they like. The treatments are not graded.",
    },
  },
};
