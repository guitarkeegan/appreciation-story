/** What "Play it" gives the rest of the site. See src/mechanics/mechanic.ts. */
import type { RowBase } from "../../foundation/grading";
import type { PlayItLesson } from "../../foundation/lesson";
import type { MechanicEntry } from "../mechanic";
import { climbEndWords, playItRow, playSpreadsheet, type PlayRowScores } from "./grading";
import { readPlayResult } from "./result";

function cells(scores: RowBase): string[] {
  const s = scores as PlayRowScores;
  return [s.complete ? "Both takes" : "A take is missing", String(s.takes), climbEndWords(s), s.instrument];
}

export const playIt: MechanicEntry<PlayItLesson> = {
  screen: async () => {
    const [{ PlayIt }, { withOverrides }] = await Promise.all([import("./PlayIt"), import("./overrides")]);
    return (lesson, options) =>
      PlayIt(options.mode === "debug" ? withOverrides(lesson, new URLSearchParams(location.search)) : lesson, options);
  },
  results: {
    row: (encoded, result) => {
      const read = readPlayResult(result);
      return read ? playItRow(encoded, result, read) : undefined;
    },
    page: (result) => {
      const read = readPlayResult(result);
      if (!read) return undefined;
      return import("./ResultPage").then(
        ({ PlayItResult }) =>
          () =>
            PlayItResult({ result, read }),
      );
    },
    table: {
      caption: "Playing results, flagged ones first",
      headings: ["Result", "Climb takes", "Climb ended", "Instrument"],
      cells,
      toSpreadsheet: playSpreadsheet,
      note: "Climb takes counts every climb a student started, ruined ones too. Practice takes are not counted. Each name opens the result page, which replays both takes.",
    },
  },
};
