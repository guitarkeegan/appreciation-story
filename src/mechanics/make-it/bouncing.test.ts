import { describe, expect, it } from "vitest";
import { findLesson, type BounceLesson } from "../../foundation/lesson";
import { decodeResult, encodeResult, MAX_ENCODED_LENGTH } from "../../foundation/result-link";
import { rowOf } from "../registry";
import { pathWords, questionWords, readBounceResult, toEnvelope } from "./bounce-result";
import {
  answer,
  askedOf,
  bounce,
  canFinish,
  cleanWritten,
  finish,
  fitsLesson,
  freeTracks,
  goBack,
  liveWithIt,
  mixOf,
  newProgress,
  overdubCount,
  present,
  setFader,
  setOverdub,
  setOverdubLevel,
  setTrackOne,
  withTrack,
  write,
  type BounceProgress,
} from "./bouncing";
import { makeCells, makeSpreadsheet, MAKE_COLUMNS, type MakeRowScores } from "./grading";

const lesson = findLesson("week-1/bounce-down") as BounceLesson;
const NOW = 1_800_000_000;
const WRONG = (lesson.question.correct + 1) % lesson.question.options.length;

/** The bass set quietest, then bounced. */
function bounced(): BounceProgress {
  return bounce(setFader(newProgress("ABC234", lesson), lesson, 1, -9), lesson, NOW);
}

/** Bounced, one new part added, played to the band, and the one fader pushed. */
function atChoice(): BounceProgress {
  const asked = present(setOverdub(bounced(), lesson, 0, 0), lesson);
  return setTrackOne(asked, lesson, 4);
}

/** Lived with it, answered wrongly then rightly, written and finished. */
function finished(): BounceProgress {
  const questions = liveWithIt(atChoice());
  const answered = answer(answer(questions, lesson, WRONG, NOW + 10), lesson, lesson.question.correct, NOW + 20);
  return finish(write(answered, lesson, "  A   tambourine,\nfor the chorus. "), lesson, NOW + 30);
}

describe("the lesson file", () => {
  it("has a right answer among its options, and parts for the shelf", () => {
    expect(lesson.question.options[lesson.question.correct]).toBeTypeOf("string");
    expect(lesson.extras.length).toBeGreaterThanOrEqual(lesson.minOverdubs);
    expect(lesson.fader.startDb).toBeGreaterThan(lesson.fader.minDb);
  });
});

describe("balancing and bouncing", () => {
  it("moves a fader inside its travel, until the bounce", () => {
    const moved = setFader(newProgress("ABC234", lesson), lesson, 0, 99);
    expect(moved.levels[0]).toBe(lesson.fader.maxDb);
    expect(setFader(bounced(), lesson, 0, 3)).toEqual(bounced());
  });

  it("frees the other tracks and settles what the band will ask for", () => {
    const tape = bounced();
    expect(tape.step).toBe("overdub");
    expect(tape.bounces).toBe(1);
    expect(tape.asked).toBe(1);
    expect(tape.overdubs).toEqual(Array.from({ length: freeTracks(lesson) }, () => null));
    expect(tape.t).toBe(NOW);
  });

  it("asks for the first of the quietest in a tie", () => {
    expect(askedOf(lesson, [0, 0, 0, 0])).toBe(0);
    expect(askedOf(lesson, [0, -3, -3, 2])).toBe(1);
  });
});

describe("overdubbing", () => {
  it("puts a part on one track at a time", () => {
    const first = setOverdub(bounced(), lesson, 0, 1);
    const moved = setOverdub(first, lesson, 2, 1);
    expect(moved.overdubs).toEqual([null, null, 1]);
    expect(overdubCount(setOverdub(moved, lesson, 2, null))).toBe(0);
  });

  it("refuses a part the shelf does not have", () => {
    expect(setOverdub(bounced(), lesson, 0, 9)).toEqual(bounced());
  });

  it("needs enough new parts before the band will listen", () => {
    expect(present(bounced(), lesson)).toEqual(bounced());
    expect(present(setOverdub(bounced(), lesson, 0, 0), lesson).step).toBe("request");
  });

  it("sets a new part's level", () => {
    const set = setOverdubLevel(setOverdub(bounced(), lesson, 0, 0), lesson, 0, -6);
    expect(set.overdubLevels[0]).toBe(-6);
  });
});

describe("the request", () => {
  it("moves on only when the one fader has been moved", () => {
    const asked = present(setOverdub(bounced(), lesson, 0, 0), lesson);
    expect(setTrackOne(asked, lesson, asked.trackOne).step).toBe("request");
    expect(setTrackOne(asked, lesson, 4).step).toBe("choice");
  });

  it("does not count a move of the one fader before the band has asked", () => {
    expect(setTrackOne(bounced(), lesson, 4).step).toBe("overdub");
  });

  it("names the instrument in the band's lines", () => {
    expect(withTrack("More {track}, and only the {track}.", lesson, 1)).toBe("More bass, and only the bass.");
  });
});

describe("the choice", () => {
  it("goes back once: the new parts are wiped, and the second mix is accepted", () => {
    const back = goBack(atChoice(), lesson);
    expect(back.step).toBe("balance");
    expect(overdubCount(back)).toBe(0);
    expect(back.levels[1]).toBe(-9);

    const again = bounce(setFader(back, lesson, 1, 2), lesson, NOW + 60);
    expect(again.bounces).toBe(2);
    // The band asked for the bass, and still does, though it is no longer the quietest.
    expect(again.asked).toBe(1);
    expect(present(setOverdub(again, lesson, 1, 1), lesson).step).toBe("questions");
  });

  it("can be lived with, which goes straight to the questions", () => {
    const lived = liveWithIt(atChoice());
    expect(lived.step).toBe("questions");
    expect(lived.path).toBe("live");
  });
});

describe("the questions", () => {
  it("lets a wrong answer be tried again and remembers the first", () => {
    const wrong = answer(liveWithIt(atChoice()), lesson, WRONG, NOW);
    expect(wrong.answered).toBe(false);
    const right = answer(wrong, lesson, lesson.question.correct, NOW + 1);
    expect(right.answered).toBe(true);
    expect(right.firstRight).toBe(false);
    expect(right.tries).toBe(2);
    expect(answer(right, lesson, WRONG, NOW + 2)).toEqual(right);
  });

  it("needs both answers to finish", () => {
    const answered = answer(liveWithIt(atChoice()), lesson, lesson.question.correct, NOW);
    expect(canFinish(answered, lesson)).toBe(false);
    expect(canFinish(write(answered, lesson, "   "), lesson)).toBe(false);
    expect(finish(answered, lesson, NOW)).toEqual(answered);
    expect(finished().step).toBe("done");
  });

  it("tidies the written answer and keeps it inside the limit", () => {
    expect(finished().written).toBe("A tambourine, for the chorus.");
    expect(cleanWritten(lesson, "x".repeat(999)).length).toBe(lesson.written.maxChars);
  });
});

describe("mixOf", () => {
  it("is silent for a fader at the bottom and for a part on no track", () => {
    const tape = setOverdubLevel(setOverdub(bounced(), lesson, 0, 1), lesson, 0, -6);
    const mix = mixOf(lesson, { ...tape, levels: [lesson.fader.minDb, -9, 0, 0], bounced: true });
    expect(mix.levels[0]).toBe(-Infinity);
    expect(mix.extras).toEqual([-Infinity, -6, -Infinity, -Infinity]);
  });

  it("plays no new part before the bounce", () => {
    const tape = setOverdub(bounced(), lesson, 0, 1);
    expect(mixOf(lesson, { ...tape, bounced: false }).extras).toEqual(lesson.extras.map(() => -Infinity));
  });
});

describe("fitsLesson", () => {
  it("takes progress made for this lesson and refuses any other shape", () => {
    const progress = newProgress("ABC234", lesson);
    expect(fitsLesson(progress, lesson)).toBe(true);
    expect(fitsLesson(undefined, lesson)).toBe(false);
    expect(fitsLesson({ ...progress, levels: [0] }, lesson)).toBe(false);
    expect(fitsLesson({ ...progress, overdubs: [9, null, null] }, lesson)).toBe(false);
  });
});

/** A result as it comes back out of a link. */
function through(progress: BounceProgress, debug = false) {
  const envelope = toEnvelope(lesson, progress, debug, "Ada Lovelace")!;
  const encoded = encodeResult(envelope);
  const decoded = decodeResult(encoded);
  if (!decoded.ok) throw new Error("the result did not survive its link");
  return { encoded, result: decoded.result, read: readBounceResult(decoded.result)! };
}

describe("the result link", () => {
  it("has nothing to hand in before the bounce or without a name", () => {
    expect(toEnvelope(lesson, newProgress("ABC234", lesson), false, "Ada")).toBeUndefined();
    expect(toEnvelope(lesson, bounced(), false, "")).toBeUndefined();
  });

  it("stays well inside the limit with the longest written answer", () => {
    const answered = answer(liveWithIt(atChoice()), lesson, lesson.question.correct, NOW);
    const long = finish(write(answered, lesson, "W".repeat(lesson.written.maxChars)), lesson, NOW);
    expect(through(long).encoded.length).toBeLessThan(MAX_ENCODED_LENGTH / 2);
  });

  it("keeps the path, the answers and the mix", () => {
    const { read } = through(finished());
    expect(read.complete).toBe(true);
    expect(read.path).toBe("live");
    expect(read.firstRight).toBe(false);
    expect(read.tries).toBe(2);
    expect(read.written).toBe("A tambourine, for the chorus.");
    expect(read.asked).toBe("Bass");
    expect(read.overdubs).toEqual(["Track 2: Backing voices"]);
    expect(read.mix).toEqual({
      levels: [0, -9, 0, 0],
      bounced: true,
      trackOne: 4,
      extras: [0, -Infinity, -Infinity, -Infinity],
    });
    expect(pathWords(read.path)).toBe("Lived with the mix");
    expect(questionWords(read)).toBe("Wrong the first time (2 answers)");
  });

  it("reads a bounce that is not finished as not complete", () => {
    const { read } = through(bounced());
    expect(read.complete).toBe(false);
    expect(read.path).toBeUndefined();
    expect(read.firstRight).toBeUndefined();
  });

  it("is not read as a tape loop, and a loop is not read as a bounce", () => {
    const { result } = through(finished());
    expect(readBounceResult({ ...result, a: "week-1/cut-a-loop" })).toBeUndefined();
    expect(readBounceResult({ ...result, d: { s: 1, e: 2 } })).toBeUndefined();
  });
});

describe("the grading row", () => {
  it("is made by this mechanic and fills the bounce's own columns", () => {
    const { encoded, result } = through(finished(), true);
    const row = rowOf(encoded, result);
    expect(row.flags).toEqual(["test"]);
    expect(row.scores).toMatchObject({ mechanic: "make-it", kind: "bounce", complete: true, path: "live" });
    expect(makeCells(row.scores as MakeRowScores)).toHaveLength(4);

    const lines = makeSpreadsheet([row], () => "LINK").split("\n");
    const cells = lines[1]!.split("\t");
    expect(lines[0]!.split("\t")).toEqual([...MAKE_COLUMNS]);
    expect(cells.length).toBe(MAKE_COLUMNS.length);
    expect(cells[1]).toBe("Bounce");
    expect(cells[MAKE_COLUMNS.indexOf("Loop: adjustments")]).toBe("");
    expect(cells[MAKE_COLUMNS.indexOf("Bounce: written answer")]).toBe("A tambourine, for the chorus.");
  });
});
