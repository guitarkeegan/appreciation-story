import { describe, expect, it } from "vitest";
import { findLesson, type CompareItLesson } from "../../foundation/lesson";
import { decodeResult, encodeResult, MAX_ENCODED_LENGTH } from "../../foundation/result-link";
import { rowOf } from "../registry";
import { inFaderOrder, newProgress, nextRound, recordCheck, setLevel, type MixProgress } from "./matching";
import { offWords, readCompareResult, toEnvelope, verdictWords } from "./result";

const lesson = findLesson("week-1/match-the-mix") as CompareItLesson;
const NOW = 1_800_000_000;

/** Matches the current round on its second check, so its first check keeps the lesson's wrong mix. */
function matchRound(progress: MixProgress): MixProgress {
  const first = recordCheck(progress, lesson, NOW);
  const target = inFaderOrder(lesson, lesson.rounds[first.round]!.target);
  const fixed = target.reduce((next, level, track) => setLevel(next, lesson, track, level), first);
  return recordCheck(fixed, lesson, NOW + 30);
}

function allMatched(): MixProgress {
  let progress = newProgress("ABC234", lesson);
  for (let round = 0; round < lesson.rounds.length; round++) progress = nextRound(matchRound(progress));
  return progress;
}

const through = (progress: MixProgress, debug = false) => {
  const decoded = decodeResult(encodeResult(toEnvelope(lesson, progress, debug, "Ada")!));
  if (!decoded.ok) throw new Error(decoded.reason);
  return { result: decoded.result, read: readCompareResult(decoded.result)! };
};

describe("toEnvelope", () => {
  it("gives nothing before the first check, or without a name", () => {
    expect(toEnvelope(lesson, newProgress("ABC234", lesson), false, "Ada")).toBeUndefined();
    expect(toEnvelope(lesson, matchRound(newProgress("ABC234", lesson)), false, "")).toBeUndefined();
  });

  it("fits a finished lesson and the longest name inside the limit for a link", () => {
    const envelope = toEnvelope(lesson, allMatched(), true, "N".repeat(60))!;
    expect(encodeResult(envelope).length).toBeLessThan(MAX_ENCODED_LENGTH);
  });
});

describe("readCompareResult", () => {
  it("reads back an unfinished result as the student saw it", () => {
    const { read } = through(recordCheck(newProgress("ABC234", lesson), lesson, NOW));
    expect(read.complete).toBe(false);
    expect(read.matched).toBe(0);
    expect(read.total).toBe(lesson.rounds.length);
    expect(read.rounds).toHaveLength(1);
    expect(read.checks).toBe(1);
    expect(read.rounds[0]!.first.map((line) => line.track)).toEqual(lesson.tracks.map((track) => track.name));
    expect(verdictWords(read)).toBe(`Not complete: 0 of ${lesson.rounds.length} rounds matched`);
  });

  it("keeps the first check of each round, not the check that matched it", () => {
    const { read } = through(allMatched());
    expect(read.complete).toBe(true);
    expect(read.checks).toBe(lesson.rounds.length * 2);
    // Only the faders the student could move are counted.
    const open = lesson.rounds.reduce((sum, round) => sum + lesson.tracks.length - (round.locked?.length ?? 0), 0);
    expect(read.firstOf).toBe(open);
    expect(read.rounds[0]!.first.filter((line) => line.locked)).toHaveLength(lesson.rounds[0]!.locked?.length ?? 0);
    expect(read.firstRight).toBeLessThan(read.firstOf);
    for (const round of read.rounds) {
      expect(round.matched).toBe(true);
      expect(round.first.some((line) => !line.right)).toBe(true);
    }
    expect(verdictWords(read)).toBe("Complete: every round matched");
  });

  it("marks a result made in debug mode as a test", () => {
    expect(through(allMatched(), true).read.test).toBe(true);
    expect(through(allMatched()).read.test).toBe(false);
  });

  it("does not read another mechanic's result, or one with no rounds", () => {
    const { result } = through(allMatched());
    expect(readCompareResult({ ...result, a: "week-1/label-the-tape-box" })).toBeUndefined();
    expect(readCompareResult({ ...result, d: { r: [] } })).toBeUndefined();
    expect(readCompareResult({ ...result, d: { r: [{ f: [1, 2], fm: "1", n: 1, ok: 0 }] } })).toBeUndefined();
  });
});

describe("the grading row", () => {
  it("carries the scores and flags a test result", () => {
    const envelope = toEnvelope(lesson, allMatched(), true, "Ada")!;
    const row = rowOf(encodeResult(envelope), envelope);
    expect(row.flags).toEqual(["test"]);
    expect(row.scores).toMatchObject({
      mechanic: "compare-it",
      name: "Ada",
      complete: true,
      matched: lesson.rounds.length,
    });
  });
});

describe("offWords", () => {
  it("says which way a track was out, and by how much", () => {
    expect(offWords({ offDb: 4.5 })).toBe("Too loud by 4.5 dB");
    expect(offWords({ offDb: -15 })).toBe("Too quiet by 15.0 dB");
    expect(offWords({ offDb: 0 })).toBe("On the target");
  });
});
