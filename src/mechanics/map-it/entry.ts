/** What "Map it" gives the rest of the site. See src/mechanics/mechanic.ts. */
import type { RowBase } from "../../foundation/grading";
import type { MapItLesson } from "../../foundation/lesson";
import type { MechanicEntry } from "../mechanic";
import { mapItRow, mapSpreadsheet, type MapRowScores } from "./grading";
import { readMapResult, verdictWords } from "./result";

function cells(scores: RowBase): string[] {
  const s = scores as MapRowScores;
  return [verdictWords(s), `${s.firstRight} of ${s.total}`, String(s.checks), s.piece];
}

export const mapIt: MechanicEntry<MapItLesson> = {
  screen: async () => (await import("./MapIt")).MapIt,
  results: {
    row: (encoded, result) => {
      const read = readMapResult(result);
      return read ? mapItRow(encoded, result, read) : undefined;
    },
    page: (result) => {
      const read = readMapResult(result);
      if (!read) return undefined;
      return import("./ResultPage").then(
        ({ MapItResult }) =>
          () =>
            MapItResult({ result, read }),
      );
    },
    table: {
      caption: "Mapping results, flagged ones first",
      headings: ["Result", "First check", "Checks", "Piece"],
      cells,
      toSpreadsheet: mapSpreadsheet,
      note: "The first check is the labels a student chose before seeing any marks. A student can check as often as they like, so a low first check with many checks may mean guessing.",
    },
  },
};
