import { describe, expect, it } from "vitest";
import { findLesson, type CutLoopLesson } from "../../foundation/lesson";
import { barLines } from "../../foundation/loop-math";
import { decodeResult, encodeResult, MAX_ENCODED_LENGTH } from "../../foundation/result-link";
import { rowOf } from "../registry";
import {
  choose,
  clearMarks,
  newProgress,
  nudge,
  PLAIN,
  place,
  recordCheck,
  setOver,
  type LoopProgress,
} from "./cutting";
import { offWords, readLoopResult, toEnvelope, verdictWords } from "./result";

const lesson = findLesson("week-1/cut-a-loop") as CutLoopLesson;
const NOW = 1_800_000_000;
const LENGTH = 12;
const lines = barLines([0, 3, 6, 9], LENGTH);

/** A loop that is 200 ms long at its first check, then fixed, treated and handed in. */
function finished(): LoopProgress {
  const marked = place(place(newProgress("ABC234", lesson), lesson, "start", 3, LENGTH), lesson, "end", 6.2, LENGTH);
  const first = recordCheck(marked, lesson, lines, NOW);
  const passed = recordCheck(nudge(first, lesson, "end", -190, LENGTH), lesson, lines, NOW + 40);
  return setOver(choose(passed, lesson, 1, 1), true);
}

/** A result as it comes back out of a link. */
function through(progress: LoopProgress, debug = false) {
  const envelope = toEnvelope(lesson, progress, debug, "Ada Lovelace")!;
  const encoded = encodeResult(envelope);
  const decoded = decodeResult(encoded);
  if (!decoded.ok) throw new Error("the result did not survive its link");
  return { encoded, result: decoded.result, read: readLoopResult(decoded.result)! };
}

describe("toEnvelope", () => {
  it("has nothing to hand in before a check or without a name", () => {
    const marked = place(place(newProgress("ABC234", lesson), lesson, "start", 3, LENGTH), lesson, "end", 6, LENGTH);
    expect(toEnvelope(lesson, marked, false, "Ada")).toBeUndefined();
    expect(toEnvelope(lesson, finished(), false, "")).toBeUndefined();
  });

  it("makes a short link", () => {
    expect(through(finished()).encoded.length).toBeLessThan(MAX_ENCODED_LENGTH / 4);
  });
});

describe("readLoopResult", () => {
  it("keeps the loop, the first check and the latest", () => {
    const { read, result } = through(finished());
    expect(read.complete).toBe(true);
    expect(read.start).toBe(3);
    expect(read.end).toBeCloseTo(6.01, 6);
    expect(read.firstOffMs).toBe(200);
    expect(read.lastOffMs).toBe(10);
    expect(read.adjustments).toBe(3);
    expect(read.checks).toBe(2);
    expect(result.t).toBe(NOW + 40);
    expect(read.test).toBe(false);
  });

  it("hands in the loop that was checked, not one moved or cleared since", () => {
    const marked = place(place(newProgress("ABC234", lesson), lesson, "start", 3, LENGTH), lesson, "end", 6.2, LENGTH);
    const checked = recordCheck(marked, lesson, lines, NOW);
    const moved = nudge(checked, lesson, "end", -50, LENGTH);
    expect(through(moved).read.end).toBeCloseTo(6.2, 6);
    expect(through(moved).read.lastOffMs).toBe(200);
    expect(through(clearMarks(moved)).read.start).toBe(3);
  });

  it("keeps how the loop was treated", () => {
    const { read } = through(finished());
    expect(read.treatments).toEqual(["Tape speed: Half"]);
    expect(read.chain).toEqual({ ...PLAIN, rate: 0.5 });
    expect(read.over).toBe(true);
  });

  it("reads a loop that has not passed as plain and not complete", () => {
    const marked = place(place(newProgress("ABC234", lesson), lesson, "start", 3, LENGTH), lesson, "end", 6.2, LENGTH);
    const { read } = through(recordCheck(marked, lesson, lines, NOW));
    expect(read.complete).toBe(false);
    expect(read.treatments).toEqual([]);
    expect(read.chain).toEqual(PLAIN);
    expect(verdictWords(read)).toMatch(/^Not complete/);
  });

  it("marks a result made in debug mode", () => {
    expect(through(finished(), true).read.test).toBe(true);
  });

  it("refuses a result that is not a loop", () => {
    const { result } = through(finished());
    expect(readLoopResult({ ...result, d: { r: [] } })).toBeUndefined();
    expect(readLoopResult({ ...result, a: "week-1/match-the-mix" })).toBeUndefined();
    expect(readLoopResult({ ...result, d: { ...(result.d as object), e: 0 } })).toBeUndefined();
  });
});

describe("the grading row", () => {
  it("is made by this mechanic and names the treatments", () => {
    const { encoded, result } = through(finished());
    const row = rowOf(encoded, result);
    expect(row.flags).toEqual([]);
    expect(row.scores).toMatchObject({
      mechanic: "make-it",
      name: "Ada Lovelace",
      complete: true,
      firstOffMs: 200,
      adjustments: 3,
      treatments: ["Tape speed: Half", lesson.over!.name],
    });
  });
});

describe("offWords", () => {
  it("says which way a loop is off", () => {
    expect(offWords(200)).toBe("200 ms too long");
    expect(offWords(-45)).toBe("45 ms too short");
    expect(offWords(0)).toBe("Exactly in time");
  });
});
