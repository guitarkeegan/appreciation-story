import { describe, expect, it } from "vitest";
import { findLesson, type PlayItLesson } from "../../foundation/lesson";
import {
  advance,
  arrivedEarly,
  barSeconds,
  countdown,
  cueAt,
  endedShort,
  fallingBehind,
  headingDown,
  newTake,
  ruinAt,
  ruinAtEnd,
  takeSeconds,
  type Moment,
  type TakeKind,
  type TakeSoFar,
} from "./rules";

const lesson = findLesson("week-1/orchestra-night") as PlayItLesson;
const { rules, cues, take: shape } = lesson;

/**
 * Plays a list of moments through the rules, as a take does, and gives the
 * first reason it is ruined. Each moment is [bar, position, sounding].
 */
function play(kind: TakeKind, moments: [number, number, boolean?][], start = 0): string | undefined {
  let soFar: TakeSoFar = newTake(start);
  for (const [bar, position, sounding = true] of moments) {
    const moment: Moment = { bar, position, sounding };
    soFar = advance(soFar, moment, rules, shape);
    const reason = ruinAt(kind, soFar, moment, rules);
    if (reason) return reason;
  }
  return undefined;
}

/** A climb that keeps exactly `ahead` in front of time, sampled every tenth of a bar. */
function climbAhead(ahead: number, fromBar: number, toBar: number): [number, number][] {
  const moments: [number, number][] = [];
  for (let bar = fromBar; bar <= toBar + 1e-9; bar += 0.1) moments.push([bar, bar / shape.bars + ahead]);
  return moments;
}

describe("the lesson data", () => {
  it("is 24 bars of 4 at 80 beats per minute: 3 seconds a bar, 72 seconds a take", () => {
    expect(barSeconds(shape)).toBe(3);
    expect(takeSeconds(shape)).toBe(72);
  });

  it("has the starting thresholds of the brief", () => {
    expect(rules).toEqual({
      silentOverBars: 4,
      rushAhead: 0.25,
      rushOverBars: 2,
      arriveAt: 0.97,
      earlyBeforeBar: 23,
      backDown: 0.25,
      endBelow: 0.85,
    });
    expect(cues).toEqual({ behind: 0.35, headingDown: 0.05, countdownBars: 8 });
  });
});

describe("silent for too long", () => {
  it("allows a rest of four bars and ruins a longer one", () => {
    const rest = (bars: number): [number, number, boolean][] => [
      [1, 0.5, true],
      [1.5, 0.5, false],
      [1.5 + bars, 0.5, false],
    ];
    expect(play("free", rest(4))).toBeUndefined();
    expect(play("free", rest(4.1))).toBe("silent");
  });

  it("says the student never started when the tone has not sounded", () => {
    expect(play("free", [[4, 0.5, false]])).toBeUndefined();
    expect(play("free", [[4.1, 0.5, false]])).toBe("not-started");
  });

  it("starts counting again after each note", () => {
    const moments: [number, number, boolean][] = [
      [3.9, 0.5, false],
      [4, 0.5, true],
      [4.1, 0.5, false],
      [8, 0.5, false],
    ];
    expect(play("free", moments)).toBeUndefined();
    expect(play("free", [...moments, [8.2, 0.5, false]])).toBe("silent");
  });

  it("applies to the climb as well", () => {
    expect(play("climb", [[4.1, 0, false]])).toBe("not-started");
  });

  it("is the only rule in a free take", () => {
    expect(
      play("free", [
        [0.1, 1],
        [1, 0],
        [2, 1],
      ]),
    ).toBeUndefined();
  });
});

describe("rushing", () => {
  it("allows being 0.24 ahead for any length of time", () => {
    expect(play("climb", climbAhead(0.24, 0, 12))).toBeUndefined();
  });

  it("allows being 0.26 ahead for two bars and ruins a longer stretch", () => {
    expect(play("climb", climbAhead(0.26, 0, 1.9))).toBeUndefined();
    expect(play("climb", climbAhead(0.26, 0, 2.2))).toBe("rushing");
  });

  it("starts counting again once the student is no longer ahead", () => {
    const moments = [...climbAhead(0.26, 0, 1.9), ...climbAhead(0.1, 2, 2.5), ...climbAhead(0.26, 2.6, 4.5)];
    expect(play("climb", moments)).toBeUndefined();
  });
});

describe("arrived early", () => {
  it("ruins a take that reaches the top before bar 23 begins", () => {
    expect(play("climb", [[21.9, 0.97]], 0.9)).toBe("early");
    expect(arrivedEarly({ bar: 21.9, position: 0.97, sounding: true }, rules)).toBe(true);
  });

  it("allows the top from the start of bar 23", () => {
    expect(arrivedEarly({ bar: 22, position: 0.97, sounding: true }, rules)).toBe(false);
    expect(arrivedEarly({ bar: 23.5, position: 1, sounding: true }, rules)).toBe(false);
  });

  it("allows being just below the top before then", () => {
    expect(arrivedEarly({ bar: 21.9, position: 0.96, sounding: true }, rules)).toBe(false);
  });
});

describe("went back down", () => {
  it("allows a dip of 0.24 below the highest point and ruins one of 0.26", () => {
    expect(
      play("climb", [
        [10, 0.5],
        [10.5, 0.26],
      ]),
    ).toBeUndefined();
    expect(
      play("climb", [
        [10, 0.5],
        [10.5, 0.24],
      ]),
    ).toBe("down");
  });

  it("measures from the highest point so far, not from the last position", () => {
    expect(
      play("climb", [
        [10, 0.5],
        [10.5, 0.35],
        [11, 0.4],
        [11.5, 0.24],
      ]),
    ).toBe("down");
  });
});

describe("the end of a take", () => {
  it("ruins a climb that ends below 0.85", () => {
    expect(ruinAtEnd("climb", 0.84, rules)).toBe("short");
    expect(ruinAtEnd("climb", 0.85, rules)).toBeUndefined();
  });

  it("completes a climb between 0.85 and 0.97, and marks it as ending short", () => {
    expect(endedShort(0.85, rules)).toBe(true);
    expect(endedShort(0.96, rules)).toBe(true);
    expect(endedShort(0.97, rules)).toBe(false);
    expect(endedShort(0.84, rules)).toBe(false);
  });

  it("lets a free take end anywhere", () => {
    expect(ruinAtEnd("free", 0, rules)).toBeUndefined();
  });
});

describe("the text cues", () => {
  const at = (bar: number, position: number): Moment => ({ bar, position, sounding: true });
  const soFar = (highest: number): TakeSoFar => ({ highest, started: true });

  it("warns when the student is more than 0.35 behind time", () => {
    // Bar 12 is halfway: time is 0.5.
    expect(fallingBehind(at(12, 0.16), cues, shape)).toBe(false);
    expect(fallingBehind(at(12, 0.14), cues, shape)).toBe(true);
  });

  it("warns when the student is more than 0.05 below the highest point", () => {
    expect(headingDown(soFar(0.5), at(6, 0.46), cues)).toBe(false);
    expect(headingDown(soFar(0.5), at(6, 0.44), cues)).toBe(true);
  });

  it("counts down the last 8 bars, with the height reached", () => {
    expect(countdown(at(15.9, 0.6), cues, shape)).toBeUndefined();
    expect(countdown(at(16, 0.6), cues, shape)).toEqual({ barsLeft: 8, percent: 60 });
    expect(countdown(at(23.5, 0.904), cues, shape)).toEqual({ barsLeft: 1, percent: 90 });
    expect(countdown(at(24, 1), cues, shape)).toEqual({ barsLeft: 1, percent: 100 });
  });

  it("shows one cue at a time, the most urgent first", () => {
    expect(cueAt(soFar(0.3), at(20, 0.2), cues, shape)).toEqual({ kind: "behind" });
    expect(cueAt(soFar(0.8), at(20, 0.7), cues, shape)).toEqual({ kind: "down" });
    expect(cueAt(soFar(0.8), at(20, 0.8), cues, shape)).toEqual({ kind: "countdown", barsLeft: 4, percent: 80 });
    expect(cueAt(soFar(0.3), at(6, 0.3), cues, shape)).toBeUndefined();
  });
});
