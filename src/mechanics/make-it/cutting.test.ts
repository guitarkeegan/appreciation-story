import { describe, expect, it } from "vitest";
import { findLesson, type CutLoopLesson } from "../../foundation/lesson";
import { barLines } from "../../foundation/loop-math";
import {
  chainOf,
  choose,
  clearMarks,
  fitsLesson,
  isCut,
  judgeLoop,
  newProgress,
  nudge,
  PLAIN,
  place,
  recordCheck,
  setOver,
  treatmentWords,
  type LoopProgress,
} from "./cutting";

const lesson = findLesson("week-1/cut-a-loop") as CutLoopLesson;
const NOW = 1_800_000_000;
const LENGTH = 12;
// Bars that get shorter, as a band that speeds up plays them.
const lines = barLines([0, 3, 5.8, 8.4], LENGTH);

/** A loop from `start` to `end`. */
function cut(start: number, end: number): LoopProgress {
  const marked = place(newProgress("ABC234", lesson), lesson, "start", start, LENGTH);
  return place(marked, lesson, "end", end, LENGTH);
}

describe("the lesson file", () => {
  it("has sensible numbers", () => {
    expect(lesson.bars.length).toBeGreaterThan(0);
    expect(lesson.withinMs).toBeGreaterThan(0);
    expect(lesson.nudgeMs.small).toBeLessThan(lesson.withinMs);
    expect(lesson.tape.length).toBeGreaterThan(0);
  });

  it("starts every treatment on an option that leaves the loop plain", () => {
    for (const treatment of lesson.treatments) expect(treatment.options[0]!.chain).toEqual({});
    expect(
      chainOf(
        lesson,
        lesson.treatments.map(() => 0),
      ),
    ).toEqual(PLAIN);
  });
});

describe("judgeLoop", () => {
  it("passes one bar and two bars, measured by the recording's own bars", () => {
    expect(judgeLoop(lesson, lines, 0, 3)).toEqual({ bars: 1, offMs: 0 });
    expect(judgeLoop(lesson, lines, 3, 8.4).bars).toBe(2);
    expect(judgeLoop(lesson, lines, 3, 8.4).offMs).toBeCloseTo(0, 6);
  });

  it("does not mind where in the bar the loop starts", () => {
    // Half way through the first bar to half way through the second.
    expect(judgeLoop(lesson, lines, 1.5, 4.4).offMs).toBeCloseTo(0, 6);
  });

  it("says how far off the length is, and which way", () => {
    expect(judgeLoop(lesson, lines, 0, 3.05).offMs).toBeCloseTo(50, 6);
    expect(judgeLoop(lesson, lines, 0, 2.9).offMs).toBeCloseTo(-100, 6);
  });
});

describe("marking", () => {
  it("needs a start before an end, and counts each mark", () => {
    const fresh = newProgress("ABC234", lesson);
    expect(place(fresh, lesson, "end", 4, LENGTH)).toEqual(fresh);
    const loop = cut(1, 4);
    expect(isCut(loop)).toBe(true);
    expect(loop.adjustments).toBe(2);
  });

  it("refuses an end before the start", () => {
    const marked = place(newProgress("ABC234", lesson), lesson, "start", 5, LENGTH);
    expect(place(marked, lesson, "end", 2, LENGTH)).toEqual(marked);
  });

  it("drops the end when a new start leaves it no room", () => {
    const moved = place(cut(1, 4), lesson, "start", 6, LENGTH);
    expect(moved.start).toBe(6);
    expect(moved.end).toBeUndefined();
  });

  it("can be cleared to start again, keeping what was counted and checked", () => {
    const checked = recordCheck(cut(0, 3.2), lesson, lines, NOW);
    const cleared = clearMarks(checked);
    expect(isCut(cleared)).toBe(false);
    expect(cleared.start).toBeUndefined();
    expect(cleared.adjustments).toBe(2);
    expect(cleared.first).toBe(checked.first);
    expect(cleared.checks).toBe(1);
  });

  it("keeps both ends on the tape", () => {
    expect(place(newProgress("ABC234", lesson), lesson, "start", -2, LENGTH).start).toBe(0);
    expect(cut(1, 99).end).toBe(LENGTH);
  });
});

describe("nudging", () => {
  it("moves one end by milliseconds and counts it", () => {
    const later = nudge(cut(1, 4), lesson, "end", 10, LENGTH);
    expect(later.end).toBeCloseTo(4.01, 9);
    expect(later.start).toBe(1);
    expect(later.adjustments).toBe(3);
    expect(nudge(cut(1, 4), lesson, "start", -50, LENGTH).start).toBeCloseTo(0.95, 9);
  });

  it("does not count a press that moves nothing", () => {
    const atEnd = nudge(cut(1, 4), lesson, "end", 99_000, LENGTH);
    expect(nudge(atEnd, lesson, "end", 10, LENGTH)).toEqual(atEnd);
  });

  it("stops at the other end and at the ends of the tape", () => {
    expect(nudge(cut(1, 4), lesson, "start", 99_000, LENGTH).start).toBe(4 - lesson.minLoopSec);
    expect(nudge(cut(1, 4), lesson, "end", 99_000, LENGTH).end).toBe(LENGTH);
  });

  it("does nothing until both ends are marked", () => {
    const fresh = newProgress("ABC234", lesson);
    expect(nudge(fresh, lesson, "end", 10, LENGTH)).toEqual(fresh);
  });
});

describe("checking", () => {
  it("passes a loop inside the tolerance and keeps the first check", () => {
    const off = recordCheck(cut(0, 3.2), lesson, lines, NOW);
    expect(off.passed).toBe(false);
    expect(off.first).toBeCloseTo(200, 6);

    const fixed = recordCheck(nudge(off, lesson, "end", -190, LENGTH), lesson, lines, NOW + 30);
    expect(fixed.passed).toBe(true);
    expect(fixed.first).toBeCloseTo(200, 6);
    expect(fixed.last).toBeCloseTo(10, 6);
    expect(fixed.checks).toBe(2);
    expect(fixed.t).toBe(NOW + 30);
  });

  it("counts the edge of the tolerance as a pass", () => {
    const edge = recordCheck(cut(0, 3 + lesson.withinMs / 1000), lesson, lines, NOW);
    expect(edge.passed).toBe(true);
  });

  it("does nothing until both ends are marked", () => {
    const fresh = newProgress("ABC234", lesson);
    expect(recordCheck(fresh, lesson, lines, NOW)).toEqual(fresh);
  });

  it("freezes a loop that has passed", () => {
    const done = recordCheck(cut(0, 3), lesson, lines, NOW);
    expect(nudge(done, lesson, "end", 10, LENGTH)).toEqual(done);
    expect(place(done, lesson, "start", 2, LENGTH)).toEqual(done);
    expect(clearMarks(done)).toEqual(done);
    expect(recordCheck(done, lesson, lines, NOW + 5)).toEqual(done);
  });

  it("remembers the lesson version of the first check", () => {
    const first = recordCheck(cut(0, 3.2), lesson, lines, NOW);
    const later = recordCheck(first, { ...lesson, contentVersion: lesson.contentVersion + 1 }, lines, NOW + 1);
    expect(later.version).toBe(lesson.contentVersion);
  });
});

describe("treating", () => {
  const done = recordCheck(cut(0, 3), lesson, lines, NOW);

  it("is only for a loop that has passed", () => {
    const loop = cut(0, 3.2);
    expect(choose(loop, lesson, 0, 1)).toEqual(loop);
    expect(setOver(loop, true)).toEqual(loop);
  });

  it("builds the chain from the options chosen", () => {
    const treated = choose(choose(done, lesson, 0, 1), lesson, 1, 2);
    expect(chainOf(lesson, treated.chosen)).toEqual({ ...PLAIN, reverse: true, rate: 2 });
    expect(treatmentWords(lesson, treated.chosen)).toEqual(["Direction: Backwards", "Tape speed: Double"]);
    expect(treatmentWords(lesson, done.chosen)).toEqual([]);
  });

  it("refuses an option the treatment does not have", () => {
    expect(choose(done, lesson, 0, 9)).toEqual(done);
    expect(choose(done, lesson, 99, 0)).toEqual(done);
  });

  it("switches the other tracks in", () => {
    expect(setOver(done, true).over).toBe(true);
  });
});

describe("fitsLesson", () => {
  it("takes progress made for this lesson and refuses any other shape", () => {
    const progress = newProgress("ABC234", lesson);
    expect(fitsLesson(progress, lesson)).toBe(true);
    expect(fitsLesson(undefined, lesson)).toBe(false);
    expect(fitsLesson({ ...progress, chosen: [0] }, lesson)).toBe(false);
    expect(fitsLesson({ ...progress, chosen: progress.chosen.map(() => 9) }, lesson)).toBe(false);
  });
});
