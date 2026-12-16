import { describe, expect, it } from "vitest";
import { lessonIdOfKey, lessonKey } from "./storage";

describe("the key of a lesson's saved work", () => {
  it("is the kind, the lesson, then the rest, leaving out what is empty", () => {
    expect(lessonKey("progress", "week-1/find-the-tempo", "v3", "")).toBe("progress:week-1/find-the-tempo:v3");
    expect(lessonKey("map", "week-1/label-the-tape-box", "lucy", "debug")).toBe(
      "map:week-1/label-the-tape-box:lucy:debug",
    );
    expect(lessonKey("play", "week-1/orchestra-night", false)).toBe("play:week-1/orchestra-night");
  });

  it("names its lesson", () => {
    expect(lessonIdOfKey(lessonKey("play", "week-1/orchestra-night", "debug"))).toBe("week-1/orchestra-night");
    expect(lessonIdOfKey(lessonKey("progress", "week-1/find-the-tempo", "v3"))).toBe("week-1/find-the-tempo");
  });

  it("gives nothing for a key with one part", () => {
    expect(lessonIdOfKey("student-name")).toBeUndefined();
  });
});
