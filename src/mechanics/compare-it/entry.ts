/** What "Compare it" gives the rest of the site. See src/mechanics/mechanic.ts. */
import type { RowBase } from "../../foundation/grading";
import type { CompareItLesson } from "../../foundation/lesson";
import type { MechanicEntry } from "../mechanic";
import { compareItRow, compareSpreadsheet, type CompareRowScores } from "./grading";
import { readCompareResult, verdictWords } from "./result";

function cells(scores: RowBase): string[] {
  const s = scores as CompareRowScores;
  return [
    verdictWords({ complete: s.complete, matched: s.matched, total: s.rounds }),
    `${s.firstRight} of ${s.firstOf} tracks`,
    String(s.checks),
  ];
}

export const compareIt: MechanicEntry<CompareItLesson> = {
  screen: async () => (await import("./CompareIt")).CompareIt,
  results: {
    row: (encoded, result) => {
      const read = readCompareResult(result);
      return read ? compareItRow(encoded, result, read) : undefined;
    },
    page: (result) => {
      const read = readCompareResult(result);
      if (!read) return undefined;
      return import("./ResultPage").then(
        ({ CompareItResult }) =>
          () =>
            CompareItResult({ result, read }),
      );
    },
    table: {
      caption: "Mix matching results, flagged ones first",
      headings: ["Result", "First checks", "Checks"],
      cells,
      toSpreadsheet: compareSpreadsheet,
      note: "The first checks are the tracks a student had right the first time they checked each round, before seeing any marks. A student can check as often as they like, so few tracks right with many checks may mean guessing.",
    },
  },
};
