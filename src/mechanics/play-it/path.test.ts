import { describe, expect, it } from "vitest";
import { findLesson, type PlayItLesson } from "../../foundation/lesson";
import { createRecorder, decodePath, encodePath, lineOf, pitchCount, soundCount, type Path } from "./path";
import { barSeconds } from "./rules";

const lesson = findLesson("week-1/orchestra-night") as PlayItLesson;
const shape = lesson.take;
const barSec = barSeconds(shape);
const FRAME_SEC = 1 / 60;

/**
 * Records a take as the screen does: an update on every screen frame, and one
 * at the instant the tone starts or stops. `soundingAt` and `positionAt` say
 * what the student is doing at a time in seconds.
 */
function record(
  soundingAt: (sec: number) => boolean,
  positionAt: (sec: number) => number = () => 0.5,
  changes: number[] = [],
  frameSec = FRAME_SEC,
): Path {
  const recorder = createRecorder(shape);
  const total = barSec * shape.bars;
  const times = [...changes];
  for (let sec = 0; sec <= total + frameSec; sec += frameSec) times.push(sec);
  times.sort((a, b) => a - b);
  for (const sec of times) recorder.update(sec / barSec, positionAt(sec), soundingAt(sec));
  return recorder.path();
}

/** How many notes a path holds: the times the tone goes from off to on. */
function notesIn(sound: readonly boolean[]): number {
  return sound.filter((on, slot) => on && !sound[slot - 1]).length;
}

describe("the recorder", () => {
  it("keeps pitch 4 times per bar and sound 64 times per bar", () => {
    const path = record(() => true);
    // 96 steps, and the position at the very end.
    expect(path.pitch).toHaveLength(97);
    expect(path.sound).toHaveLength(1536);
    expect(pitchCount(shape)).toBe(97);
    expect(soundCount(shape)).toBe(1536);
  });

  it("keeps the position the student was at, in steps a link can hold", () => {
    const total = barSec * shape.bars;
    const path = record(
      () => true,
      (sec) => sec / total,
    );
    path.pitch.forEach((position, index) => {
      expect(position).toBeCloseTo(index / 96, 1);
      expect(Math.round(position * 255) / 255).toBe(position);
    });
  });

  it("keeps a rest in every bar", () => {
    // Each bar: sound for three beats, then a rest of one beat.
    const beat = barSec / shape.beatsPerBar;
    const changes = Array.from({ length: shape.bars }, (_, bar) => [bar * barSec, bar * barSec + 3 * beat]).flat();
    const path = record((sec) => sec % barSec < 3 * beat, undefined, changes);
    for (let bar = 0; bar < shape.bars; bar++) {
      const slots = path.sound.slice(bar * 64, (bar + 1) * 64);
      expect(slots.slice(0, 48).every(Boolean), `bar ${bar + 1} sounds`).toBe(true);
      expect(
        slots.slice(48).every((on) => !on),
        `bar ${bar + 1} rests`,
      ).toBe(true);
    }
  });

  it("keeps sixteenth notes at 80 beats per minute, wherever they fall against the slots", () => {
    const sixteenth = barSec / 16;
    for (const offset of [0, 0.011, 0.023, 0.04]) {
      // Each sixteenth: sound for half of it, then silence.
      const on = (sec: number) => sec >= offset && (sec - offset) % sixteenth < sixteenth / 2;
      const changes: number[] = [];
      for (let start = offset; start < barSec * shape.bars; start += sixteenth) {
        changes.push(start, start + sixteenth / 2);
      }
      const path = record(on, undefined, changes);
      const expected = Math.floor((barSec * shape.bars - offset) / sixteenth);
      expect(Math.abs(notesIn(path.sound) - expected), `offset ${offset}`).toBeLessThanOrEqual(1);
    }
  });

  it("keeps sixteenth notes when it hears of them only on screen frames", () => {
    const sixteenth = barSec / 16;
    const path = record((sec) => sec % sixteenth < sixteenth / 2);
    expect(Math.abs(notesIn(path.sound) - 16 * shape.bars)).toBeLessThanOrEqual(1);
  });

  it("creates no rest when 200 ms pass between updates", () => {
    const path = record(
      () => true,
      () => 0.5,
      [],
      0.2,
    );
    expect(path.sound.every(Boolean)).toBe(true);
    expect(notesIn(path.sound)).toBe(1);
  });

  it("counts time before the first sound, and after the last update, as silence", () => {
    const recorder = createRecorder(shape);
    recorder.update(1, 0.25, true);
    recorder.update(2, 0.25, false);
    const path = recorder.path();
    expect(path.sound.slice(0, 64).every((on) => !on)).toBe(true);
    expect(path.sound.slice(64, 128).every(Boolean)).toBe(true);
    expect(path.sound.slice(128).every((on) => !on)).toBe(true);
    expect(path.pitch.every((position) => position === path.pitch[0])).toBe(true);
  });
});

describe("the end of a take", () => {
  it("keeps where the student was when the last bar ended", () => {
    const total = barSec * shape.bars;
    // At 0.9 a quarter of a bar before the end, and at the top when it ends.
    const path = record(
      () => true,
      (sec) => (sec >= total ? 1 : 0.9),
    );
    expect(path.pitch.at(-2)).toBeCloseTo(0.9, 2);
    expect(path.pitch.at(-1)).toBe(1);
    expect(lineOf(path).position.at(-1)).toBeGreaterThan(0.99);
  });
});

describe("a path in a link", () => {
  const sixteenth = barSec / 16;
  const busy = record(
    (sec) => sec % sixteenth < sixteenth / 2,
    (sec) => 0.5 + 0.5 * Math.sin(sec),
  );

  it("survives encoding and decoding unchanged", () => {
    expect(decodePath(encodePath(busy), shape)).toEqual(busy);
  });

  it("takes about one byte per pitch and one bit per sound slot", () => {
    // 97 bytes of pitch and 192 of sound, as base64: 386 characters.
    expect(encodePath(busy)).toHaveLength(386);
  });

  it("gives nothing for text that is not a path of this shape", () => {
    expect(decodePath("", shape)).toBeUndefined();
    expect(decodePath("not base64 !", shape)).toBeUndefined();
    expect(decodePath(encodePath(busy).slice(4), shape)).toBeUndefined();
    expect(decodePath(encodePath(busy), { ...shape, bars: 12 })).toBeUndefined();
  });
});

describe("a path laid out as a line", () => {
  it("has one point for each sound slot, with the pitch drawn straight between kept positions", () => {
    const path: Path = { pitch: [0, 1], sound: [true, true, false, true] };
    const line = lineOf(path);
    expect(line.sounding).toEqual([true, true, false, true]);
    expect(line.position).toEqual([0, 0.25, 0.5, 0.75]);
  });
});
