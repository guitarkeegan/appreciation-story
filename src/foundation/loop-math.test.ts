import { describe, expect, it } from "vitest";
import { barAt, barLines, cutLoop, mixDown, reversed, rmsOf, timeAtBar } from "./loop-math";

// Bars of uneven length, as a band without a click plays them.
const lines = barLines([1, 3, 5.5], 8);

describe("barAt and timeAtBar", () => {
  it("count bars by the recording's own bar lines", () => {
    expect(barAt(lines, 1)).toBe(0);
    expect(barAt(lines, 2)).toBe(0.5);
    expect(barAt(lines, 5.5)).toBe(2);
    expect(barAt(lines, 6.75)).toBe(2.5);
  });

  it("carry the nearest bar's length on past either end", () => {
    expect(barAt(lines, 0)).toBe(-0.5);
    expect(barAt(lines, 8)).toBe(3);
    expect(barAt(lines, 10.5)).toBe(4);
    expect(timeAtBar(lines, 4)).toBe(10.5);
    expect(timeAtBar(lines, -0.5)).toBe(0);
  });

  it("undo each other", () => {
    for (const seconds of [0.2, 1, 2.7, 4.9, 5.5, 7.99, 9]) {
      expect(timeAtBar(lines, barAt(lines, seconds))).toBeCloseTo(seconds, 9);
    }
  });
});

describe("cutLoop", () => {
  const ramp = Float32Array.from({ length: 100 }, (_, at) => at);

  it("takes the samples between the two times", () => {
    const loop = cutLoop(ramp, 10, 2, 5, 0);
    expect(loop.length).toBe(30);
    expect(loop[0]).toBe(20);
    expect(loop[29]).toBe(49);
  });

  it("ends on what came just before its start, so the join does not click", () => {
    const loop = cutLoop(ramp, 10, 2, 5, 0.4);
    // The last sample is nearly the one before the start, and the fade leaves the rest alone.
    expect(loop[29]).toBeCloseTo(49 * 0.125 + 19 * 0.875, 5);
    expect(loop[25]).toBe(45);
  });

  it("stays inside the tape", () => {
    expect(cutLoop(ramp, 10, -3, 99, 0).length).toBe(100);
    expect(cutLoop(ramp, 10, 5, 5, 0).length).toBe(1);
  });
});

describe("reversed, mixDown and rmsOf", () => {
  it("turn the samples round without changing the original", () => {
    const samples = Float32Array.from([1, 2, 3]);
    expect([...reversed(samples)]).toEqual([3, 2, 1]);
    expect([...samples]).toEqual([1, 2, 3]);
  });

  it("add tracks at their gains, as long as the shortest", () => {
    const mix = mixDown([Float32Array.from([1, 1, 1]), Float32Array.from([2, 4])], [1, 0.5]);
    expect([...mix]).toEqual([2, 3]);
  });

  it("measure how loud samples are", () => {
    expect(rmsOf(Float32Array.from([0.5, -0.5, 0.5, -0.5]), 1)).toBeCloseTo(0.5, 9);
    expect(rmsOf(new Float32Array(0))).toBe(0);
  });
});
