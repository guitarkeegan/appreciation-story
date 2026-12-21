/**
 * What "Make it" gives the rest of the site. See src/mechanics/mechanic.ts.
 *
 * "Make it" has more than one kind of lesson. Each kind has its own screen,
 * its own result and its own result page, and this file sends a lesson or a
 * result to the kind it belongs to.
 */
import type { RowBase } from "../../foundation/grading";
import type { MakeItLesson } from "../../foundation/lesson";
import type { MechanicEntry } from "../mechanic";
import { readBounceResult } from "./bounce-result";
import { bounceRow, loopRow, MAKE_HEADINGS, makeCells, makeSpreadsheet, type MakeRowScores } from "./grading";
import { readLoopResult } from "./result";

export const makeIt: MechanicEntry<MakeItLesson> = {
  screen: async () => {
    const [{ CutLoop }, { BounceDown }] = await Promise.all([import("./CutLoop"), import("./BounceDown")]);
    return (lesson, options) => (lesson.kind === "loop" ? CutLoop(lesson, options) : BounceDown(lesson, options));
  },
  results: {
    row: (encoded, result) => {
      const loop = readLoopResult(result);
      if (loop) return loopRow(encoded, result, loop);
      const bounced = readBounceResult(result);
      return bounced ? bounceRow(encoded, result, bounced) : undefined;
    },
    page: (result) => {
      const loop = readLoopResult(result);
      if (loop) {
        return import("./ResultPage").then(
          ({ MakeItResult }) =>
            () =>
              MakeItResult({ result, read: loop }),
        );
      }
      const bounced = readBounceResult(result);
      if (!bounced) return undefined;
      return import("./BounceResultPage").then(
        ({ BounceResultPage }) =>
          () =>
            BounceResultPage({ result, read: bounced }),
      );
    },
    table: {
      caption: "Results of things made, flagged ones first",
      headings: MAKE_HEADINGS,
      cells: (scores: RowBase) => makeCells(scores as MakeRowScores),
      toSpreadsheet: makeSpreadsheet,
      note: "A tape loop is scored on its first check: how far its length was from a whole number of bars the first time the student checked it. A bounce is complete once both questions are answered, and its scored part is whether the multiple-choice question was right the first time. Treatments, new parts and written answers are not graded.",
    },
  },
};
