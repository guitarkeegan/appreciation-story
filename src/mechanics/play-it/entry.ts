/** What "Play it" gives the rest of the site. See src/mechanics/mechanic.ts. */
import type { PlayItLesson } from "../../foundation/lesson";
import type { MechanicEntry } from "../mechanic";

/** No results yet: the result page and the grading table arrive with issues #33 and #34. */
export const playIt: MechanicEntry<PlayItLesson> = {
  screen: async () => (await import("./PlayIt")).PlayIt,
};
