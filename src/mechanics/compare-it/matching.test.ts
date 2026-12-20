import { describe, expect, it } from "vitest";
import { findLesson, type CompareItLesson } from "../../foundation/lesson";
import {
  errorsOf,
  fitsLesson,
  heardLevels,
  inFaderOrder,
  judge,
  lockedOf,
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

describe("errorsOf with locked faders", () => {
  it("measures the other tracks against the locked ones", () => {
    // Both open tracks are 8 dB too loud. Without the lock, the locked pair would look 4 dB too quiet.
    expect(errorsOf([0, 0, 8, 8], [0, 0, 0, 0], [true, true, false, false])).toEqual([0, 0, 8, 8]);
    expect(errorsOf([0, 0, 8, 8], [0, 0, 0, 0])).toEqual([-4, -4, 4, 4]);
  });
});

describe("a silent track", () => {
  it("is never right, even when every track is as far below the target as the others", () => {
    const last = lesson.rounds.length - 1;
    const floor = lesson.tracks.map(() => lesson.fader.minDb);
    expect(judge(lesson, last, floor).marks).toEqual(lesson.tracks.map(() => false));
  });

  it("marks nothing right until more than half the tracks sound, where no fader is locked", () => {
    const last = lesson.rounds.length - 1;
    expect(lockedOf(lesson, last)).not.toContain(true);
    const target = inFaderOrder(lesson, lesson.rounds[last]!.target);
    const floor = lesson.fader.minDb;
    // One fader raised alone is its own measure, so it would be right at any level.
    expect(judge(lesson, last, [lesson.fader.maxDb, floor, floor, floor]).marks).toEqual([false, false, false, false]);
    expect(judge(lesson, last, [target[0]!, target[1]!, floor, floor]).marks).toEqual([false, false, false, false]);
    expect(judge(lesson, last, [target[0]!, target[1]!, target[2]!, floor]).marks).toEqual([true, true, true, false]);
  });

  it("does not make the tracks that sound look wrong", () => {
    const floor = -18;
    // Three tracks on the target and one silent: the three are measured against each other.
    expect(errorsOf([0, -6, 0, floor], [0, -6, 0, 3], undefined, floor).slice(0, 3)).toEqual([0, 0, 0]);
  });
});

describe("marksOf", () => {
  it("counts a track at the edge of the tolerance as right", () => {
    expect(marksOf([3, -3, 3.1, 0], 3)).toEqual([true, true, false, true]);
  });
});

describe("the lesson file", () => {
  it("starts every round unmatched, with a target inside the fader's travel", () => {
    const starts = newProgress("ABC234", lesson).rounds;
    lesson.rounds.forEach((round, index) => {
      const start = starts[index]!.levels;
      const target = inFaderOrder(lesson, round.target);
      expect(judge(lesson, index, start).marks.every(Boolean), `round ${index + 1}`).toBe(false);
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
      }
    }
  });
});

describe("locked faders", () => {
  it("name tracks of the lesson", () => {
    const ids = lesson.tracks.map((track) => track.id);
    for (const round of lesson.rounds) for (const id of round.locked ?? []) expect(ids).toContain(id);
  });

  it("leave at least one fader to move in every round", () => {
    lesson.rounds.forEach((_, index) => expect(lockedOf(lesson, index)).toContain(false));
  });

  it("do not move", () => {
    const progress = newProgress("ABC234", lesson);
    const held = lockedOf(lesson, 0).indexOf(true);
    expect(held).toBeGreaterThanOrEqual(0);
    expect(setLevel(progress, lesson, held, progress.rounds[0]!.levels[held]! + 2)).toEqual(progress);
  });
});

/** A fader of the first round that the student can move. */
const OPEN = lockedOf(lesson, 0).indexOf(false);

describe("a round", () => {
  it("starts with the locked faders on the target and the others silent, with no marks", () => {
    const progress = newProgress("ABC234", lesson);
    lesson.rounds.forEach((round, index) => {
      const target = inFaderOrder(lesson, round.target);
      const held = lockedOf(lesson, index);
      expect(progress.rounds[index]!.levels).toEqual(
        target.map((level, track) => (held[track] ? level : lesson.fader.minDb)),
      );
    });
    expect(heardLevels(lesson, [lesson.fader.minDb, lesson.fader.minDb + lesson.fader.stepDb])).toEqual([
      -Infinity,
      lesson.fader.minDb + lesson.fader.stepDb,
    ]);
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

  it("is matched by the target at any overall level, where no fader is locked", () => {
    const free = { ...lesson, rounds: lesson.rounds.map((round) => ({ ...round, locked: [] })) };
    const target = inFaderOrder(free, free.rounds[0]!.target);
    const moved = target.reduce(
      (next, level, track) => setLevel(next, free, track, level - 5),
      newProgress("ABC234", free),
    );
    expect(recordCheck(moved, free, NOW).rounds[0]!.complete).toBe(true);
  });

  it("removes a track's mark when its fader moves, and leaves the others", () => {
    const checked = recordCheck(newProgress("ABC234", lesson), lesson, NOW);
    const moved = setLevel(checked, lesson, OPEN, checked.rounds[0]!.levels[OPEN]! + 1);
    expect(moved.rounds[0]!.marks[OPEN]).toBeNull();
    expect(moved.rounds[0]!.marks.filter((_, track) => track !== OPEN)).toEqual(
      checked.rounds[0]!.marks.filter((_, track) => track !== OPEN),
    );
  });

  it("keeps a fader inside its travel", () => {
    const pushed = setLevel(newProgress("ABC234", lesson), lesson, OPEN, 99);
    expect(pushed.rounds[0]!.levels[OPEN]).toBe(lesson.fader.maxDb);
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
