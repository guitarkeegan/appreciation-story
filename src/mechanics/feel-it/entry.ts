/** What "Feel it" gives the rest of the site. See src/mechanics/mechanic.ts. */
import type { RowBase } from "../../foundation/grading";
import type { FeelItLesson } from "../../foundation/lesson";
import type { ResultEnvelope } from "../../foundation/result-link";
import type { MechanicEntry } from "../mechanic";
import { feelItRow, toSpreadsheet, type RowScores } from "./grading";
import { lessonOfResult } from "./result-lesson";
import type { FeelItDetail } from "./summary";
import { verdictWords } from "./words";

function cells(scores: RowBase): string[] {
  const s = scores as RowScores;
  return [
    verdictWords({ p: s.passed ? 1 : 0 }),
    `${s.bpm} against ${s.targetBpm}`,
    `${s.steadinessLabel} (${s.steadinessPct}%)`,
    String(s.takes),
  ];
}

export const feelIt: MechanicEntry<FeelItLesson> = {
  screen: async () => {
    const [{ FeelIt }, { withOverrides }] = await Promise.all([import("./FeelIt"), import("./overrides")]);
    return (lesson, options) =>
      FeelIt(options.mode === "debug" ? withOverrides(lesson, new URLSearchParams(location.search)) : lesson, options);
  },
  results: {
    row: (encoded, result) => {
      const row = feelItRow(encoded, result as ResultEnvelope<FeelItDetail>);
      return row.scores ? row : undefined;
    },
    page: (result) => {
      const feelItResult = result as ResultEnvelope<FeelItDetail>;
      const from = lessonOfResult(feelItResult);
      if (!from) return undefined;
      return import("./ResultPage").then(
        ({ FeelItResult }) =>
          () =>
            FeelItResult({ result: feelItResult, from }),
      );
    },
    table: {
      caption: "Tapping results, flagged ones first",
      headings: ["Result", "Tempo", "Steadiness", "Takes"],
      cells,
      toSpreadsheet,
      note: "The tempo and steadiness are those of the best take.",
    },
  },
};
