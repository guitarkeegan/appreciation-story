import { describe, expect, it } from "vitest";
import { findLesson, type PlayItLesson } from "../../foundation/lesson";
import { OVERRIDE_NAMES, withOverrides } from "./overrides";

const lesson = findLesson("week-1/orchestra-night") as PlayItLesson;
const from = (query: string) => withOverrides(lesson, new URLSearchParams(query));

describe("debug overrides", () => {
  it("changes nothing when the address gives nothing", () => {
    expect(from("debug")).toEqual(lesson);
  });

  it("puts the numbers in the address in place of the lesson's own", () => {
    const changed = from("debug&bpm=120&rushAhead=0.3&silent=2&players=12&room=0&endAt=0.9");
    expect(changed.take.bpm).toBe(120);
    expect(changed.rules.rushAhead).toBe(0.3);
    expect(changed.rules.silentOverBars).toBe(2);
    expect(changed.orchestra.players).toBe(12);
    expect(changed.sound.room.level).toBe(0);
    expect(changed.rules.endBelow).toBe(0.9);
    expect(lesson.take.bpm).toBe(80);
  });

  it("ignores a number that makes no sense", () => {
    const changed = from("debug&bpm=fast&bars=0&rushAhead=-1&silent=");
    expect(changed).toEqual(lesson);
  });

  it("keeps the last two bars for arriving when the take is made shorter", () => {
    expect(from("debug&bars=4").rules.earlyBeforeBar).toBe(3);
    expect(from("debug&bars=4&earlyBar=2").rules.earlyBeforeBar).toBe(2);
    expect(from("debug&bars=1").rules.earlyBeforeBar).toBe(1);
  });

  it("has a name for every threshold of the take rules and the cues", () => {
    const every = Object.fromEntries(OVERRIDE_NAMES.map((name) => [name, "7"]));
    const changed = from(new URLSearchParams(every).toString());
    expect(Object.values(changed.rules).every((value) => value === 7)).toBe(true);
    expect(Object.values(changed.cues).every((value) => value === 7)).toBe(true);
  });
});
