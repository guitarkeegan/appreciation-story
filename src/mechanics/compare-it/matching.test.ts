import { describe, expect, it } from "vitest";
import { findLesson, type CompareItLesson } from "../../foundation/lesson";
import {
  errorsOf,
  fitsLesson,
  inFaderOrder,
  marksOf,
  newProgress,
  nextRound,
  recordCheck,
  roundsMatched,
  setLevel,
  totalChecks,
  type MixProgress,
} from "./matching";

const lesson = findLesson("week-1/match-the-mix") as CompareItLesson;
const NOW = 1_800_000_000;

/** Sets every fader of the current round to the target, moved by `offset` decibels. */
function matched(progress: MixProgress, offset = 0): MixProgress {
  const target = inFaderOrder(lesson, lesson.rounds[progress.round]!.target);
  return target.reduce((next, level, track) => setLevel(next, lesson, track, level + offset), progress);
}

describe("errorsOf", () => {
  it("finds no error in a mix that is the target turned down", () => {
    expect(errorsOf([-4, -10, -4, -1], [0, -6, 0, 3])).toEqual([0, 0, 0, 0]);
  });

  it("puts the whole error on the one track that is out", () => {
    expect(errorsOf([0, -6, 0, -12], [0, -6, 0, 3])).toEqual([0, 0, 0, -15]);
  });

  it("says which way each track is out: above 0 is too loud", () => {
    const errors = errorsOf([2, -9, 0, 3], [0, -6, 0, 3]);
    expect(errors[0]).toBeGreaterThan(0);
    expect(errors[1]).toBeLessThan(0);
  });
});

describe("marksOf", () => {
  it("counts a track at the edge of the tolerance as right", () => {
    expect(marksOf([3, -3, 3.1, 0], 3)).toEqual([true, true, false, true]);
  });
});

describe("the lesson file", () => {
  it("starts every round unmatched, with a target and a start inside the fader's travel", () => {
    lesson.rounds.forEach((round, index) => {
      const start = inFaderOrder(lesson, round.start);
      const target = inFaderOrder(lesson, round.target);
      expect(marksOf(errorsOf(start, target), lesson.matchWithinDb).every(Boolean), `round ${index + 1}`).toBe(false);
      for (const level of [...start, ...target]) {
        expect(level).toBeGreaterThanOrEqual(lesson.fader.minDb);
        expect(level).toBeLessThanOrEqual(lesson.fader.maxDb);
      }
      // No target sits at the very bottom, where a track could not be told from a quieter one.
      for (const level of target) expect(level).toBeGreaterThan(lesson.fader.minDb);
    });
  });

  it("names a level for every fader in every round", () => {
    for (const round of lesson.rounds) {
      for (const track of lesson.tracks) {
        expect(round.target[track.id]).toBeTypeOf("number");
        expect(round.start[track.id]).toBeTypeOf("number");
      }
    }
  });
});

describe("a round", () => {
  it("starts from the lesson's wrong mix, with no marks", () => {
    const progress = newProgress("ABC234", lesson);
    expect(progress.rounds[0]!.levels).toEqual(inFaderOrder(lesson, lesson.rounds[0]!.start));
    expect(progress.rounds[0]!.marks).toEqual(lesson.tracks.map(() => null));
  });

  it("keeps the first check as it was, however many follow", () => {
    const first = recordCheck(newProgress("ABC234", lesson), lesson, NOW);
    const round = first.rounds[0]!;
    expect(round.checks).toBe(1);
    expect(round.complete).toBe(false);
    expect(round.first!.marks).toEqual(round.marks);

    const second = recordCheck(matched(first), lesson, NOW + 60);
    expect(second.rounds[0]!.complete).toBe(true);
    expect(second.rounds[0]!.checks).toBe(2);
    expect(second.rounds[0]!.first).toEqual(round.first);
    expect(second.t).toBe(NOW + 60);
  });

  it("is matched by the target at any overall level", () => {
    const quieter = recordCheck(matched(newProgress("ABC234", lesson), -5), lesson, NOW);
    expect(quieter.rounds[0]!.complete).toBe(true);
  });

  it("removes a track's mark when its fader moves, and leaves the others", () => {
    const checked = recordCheck(newProgress("ABC234", lesson), lesson, NOW);
    const moved = setLevel(checked, lesson, 0, checked.rounds[0]!.levels[0]! + 1);
    expect(moved.rounds[0]!.marks[0]).toBeNull();
    expect(moved.rounds[0]!.marks.slice(1)).toEqual(checked.rounds[0]!.marks.slice(1));
  });

  it("keeps a fader inside its travel", () => {
    const pushed = setLevel(newProgress("ABC234", lesson), lesson, 0, 99);
    expect(pushed.rounds[0]!.levels[0]).toBe(lesson.fader.maxDb);
  });

  it("cannot be changed or checked again once matched", () => {
    const done = recordCheck(matched(newProgress("ABC234", lesson)), lesson, NOW);
    expect(setLevel(done, lesson, 0, -10)).toEqual(done);
    expect(recordCheck(done, lesson, NOW + 5).rounds[0]!.checks).toBe(1);
  });
});

describe("moving through the rounds", () => {
  it("stays on a round until it is matched", () => {
    const progress = recordCheck(newProgress("ABC234", lesson), lesson, NOW);
    expect(nextRound(progress).round).toBe(0);
  });

  it("moves on after a match, and stops at the last round", () => {
    let progress = newProgress("ABC234", lesson);
    for (let round = 0; round < lesson.rounds.length; round++) {
      expect(progress.round).toBe(round);
      progress = nextRound(recordCheck(matched(progress), lesson, NOW + round));
    }
    expect(progress.round).toBe(lesson.rounds.length - 1);
    expect(roundsMatched(progress)).toBe(lesson.rounds.length);
    expect(totalChecks(progress)).toBe(lesson.rounds.length);
  });

  it("remembers the lesson version of the first check", () => {
    const first = recordCheck(newProgress("ABC234", lesson), lesson, NOW);
    const later = recordCheck(first, { ...lesson, contentVersion: lesson.contentVersion + 1 }, NOW + 1);
    expect(later.version).toBe(lesson.contentVersion);
  });
});

describe("fitsLesson", () => {
  it("takes progress made for this lesson and refuses any other shape", () => {
    const progress = newProgress("ABC234", lesson);
    expect(fitsLesson(progress, lesson)).toBe(true);
    expect(fitsLesson(undefined, lesson)).toBe(false);
    expect(fitsLesson({ ...progress, rounds: progress.rounds.slice(1) }, lesson)).toBe(false);
    expect(fitsLesson({ ...progress, round: 9 }, lesson)).toBe(false);
  });
});
