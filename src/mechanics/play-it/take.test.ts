import { describe, expect, it } from "vitest";
import { findLesson, type PlayItLesson } from "../../foundation/lesson";
import { hasSound } from "./path";
import { createTake, runSeconds, type RunKind, type TakeView } from "./take";

const lesson = findLesson("week-1/orchestra-night") as PlayItLesson;
const BAR_SEC = 3;
const COUNT_IN_SEC = 3;
const TOTAL_SEC = 75;

/**
 * Plays a take through at 60 frames a second. `at` says where the pitch is
 * and whether the tone sounds, given the bars since the take began.
 */
function play(
  kind: RunKind,
  at: (bar: number) => [position: number, sounding: boolean],
  start = 0,
): { view: TakeView; views: TakeView[]; take: ReturnType<typeof createTake> } {
  const take = createTake(kind, lesson, start);
  const views: TakeView[] = [];
  let view: TakeView = take.update(0, start, false);
  for (let sec = 0; sec <= TOTAL_SEC + 1; sec += 1 / 60) {
    const [position, sounding] = at((sec - COUNT_IN_SEC) / BAR_SEC);
    view = take.update(sec, position, sounding);
    views.push(view);
    if (view.phase === "done" || view.phase === "ruined") break;
  }
  return { view, views, take };
}

/** A steady climb to `top`, sounding all the way. */
const climbTo =
  (top: number) =>
  (bar: number): [number, boolean] => [Math.min(top, Math.max(0, (bar / 24) * top)), true];

describe("a take", () => {
  it("lasts one bar of count-in and 24 bars: 75 seconds", () => {
    expect(runSeconds(lesson)).toBe(TOTAL_SEC);
  });

  it("counts the count-in beat by beat, then the bars and beats", () => {
    const take = createTake("free", lesson, 0.5);
    expect(take.update(0, 0.5, false)).toMatchObject({ phase: "count-in", bar: 0, beat: 1 });
    expect(take.update(1.6, 0.5, false)).toMatchObject({ phase: "count-in", beat: 3 });
    expect(take.update(3.01, 0.5, true)).toMatchObject({ phase: "playing", bar: 1, beat: 1 });
    expect(take.update(3 + 3 * 4 + 0.8, 0.5, true)).toMatchObject({ phase: "playing", bar: 5, beat: 2 });
  });

  it("shows no beat in the moment before the count-in's first click", () => {
    const take = createTake("free", lesson, 0.5);
    expect(take.update(-0.1, 0.5, false)).toMatchObject({ phase: "count-in", beat: 0 });
    expect(take.update(0, 0.5, false)).toMatchObject({ phase: "count-in", beat: 1 });
  });

  it("never goes back in time", () => {
    const take = createTake("free", lesson, 0.5);
    take.update(10, 0.5, true);
    expect(take.update(9, 0.5, true).bar).toBe(3);
  });
});

describe("a free take", () => {
  it("completes with any shape, and keeps what was played", () => {
    const { view, take } = play("free", (bar) => [0.5 + 0.5 * Math.sin(bar), bar % 2 < 1.5], 0.5);
    expect(view.phase).toBe("done");
    expect(view.short).toBe(false);
    const path = take.path();
    expect(hasSound(path)).toBe(true);
    expect(path.sound.slice(0, 64).every(Boolean)).toBe(true);
    expect(path.sound.slice(100, 124).every((on) => !on)).toBe(true);
  });

  it("is ruined when the student never starts, after four bars", () => {
    const { view } = play("free", () => [0.5, false], 0.5);
    expect(view).toMatchObject({ phase: "ruined", ruin: "not-started", bar: 5 });
  });

  it("shows no cues", () => {
    const { views } = play("free", () => [0, true]);
    expect(views.every((view) => view.cue === undefined)).toBe(true);
  });
});

describe("a climb", () => {
  it("completes when the student rises steadily to the top", () => {
    const { view } = play("climb", climbTo(1));
    expect(view).toMatchObject({ phase: "done", short: false, bar: 24 });
  });

  it("completes, marked as short, when it ends between 0.85 and 0.97", () => {
    expect(play("climb", climbTo(0.9)).view).toMatchObject({ phase: "done", short: true });
  });

  it("is ruined when it ends below 0.85", () => {
    expect(play("climb", climbTo(0.8)).view).toMatchObject({ phase: "ruined", ruin: "short" });
  });

  it("is ruined at once when the student rushes, arrives early or goes back down", () => {
    expect(play("climb", (bar) => [Math.min(0.9, bar / 6), true]).view.ruin).toBe("rushing");
    expect(play("climb", (bar) => [Math.min(1, bar / 20), true]).view.ruin).toBe("early");
    expect(play("climb", (bar) => [bar < 12 ? bar / 24 : 0.2, true]).view.ruin).toBe("down");
  });

  it("shows the countdown in the last 8 bars", () => {
    const { views } = play("climb", climbTo(1));
    const first = views.find((view) => view.cue?.kind === "countdown");
    expect(first).toMatchObject({ bar: 17, cue: { kind: "countdown", barsLeft: 8 } });
  });

  it("warns a student who is falling behind, and one who is heading down", () => {
    const behind = play("climb", (bar) => [bar < 12 ? 0 : (bar - 12) / 12, true]);
    expect(behind.views.some((view) => view.cue?.kind === "behind")).toBe(true);
    const down = play("climb", (bar) => [bar < 6 ? bar / 24 : bar < 7 ? 0.15 : bar / 24, true]);
    expect(down.views.some((view) => view.cue?.kind === "down")).toBe(true);
    expect(down.view.phase).toBe("done");
  });
});

describe("leaving the page", () => {
  it("ruins a take, and the take stays ruined", () => {
    const take = createTake("climb", lesson, 0);
    take.update(20, 0.2, true);
    expect(take.leave()).toMatchObject({ phase: "ruined", ruin: "left", bar: 6 });
    expect(take.update(21, 0.3, true)).toMatchObject({ phase: "ruined", ruin: "left" });
  });
});

describe("the empty bars", () => {
  it("are counted to the end with no rules, however silent", () => {
    const { view, views } = play("empty", () => [0, false]);
    expect(view).toMatchObject({ phase: "done", bar: 24 });
    expect(views.some((each) => each.bar === 12 && each.beat === 3)).toBe(true);
  });
});
