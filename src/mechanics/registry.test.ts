import { describe, expect, it } from "vitest";
import { allLessons } from "../foundation/lesson";
import type { ResultEnvelope } from "../foundation/result-link";
import { gradingTables, MECHANICS, pageOf, rowOf } from "./registry";

describe("the registry of mechanics", () => {
  it("has an entry for the mechanic of every lesson file", () => {
    for (const lesson of allLessons()) {
      expect(Object.keys(MECHANICS), lesson.id).toContain(lesson.mechanic);
    }
  });

  it("holds the five mechanics, each with a grading table", () => {
    expect(Object.keys(MECHANICS)).toEqual(["feel-it", "map-it", "play-it", "compare-it", "make-it"]);
    expect(gradingTables().map(({ mechanic }) => mechanic)).toEqual([
      "feel-it",
      "map-it",
      "play-it",
      "compare-it",
      "make-it",
    ]);
  });

  it("flags a result that no mechanic can read, and has no page for it", () => {
    const result: ResultEnvelope = { a: "week-9/no-such-activity", c: 1, t: 1_800_000_000, k: "AAAAAA", n: 1, d: {} };
    expect(rowOf("encoded", result)).toEqual({ encoded: "encoded", flags: ["unknown"] });
    expect(pageOf(result)).toBeUndefined();
  });
});
