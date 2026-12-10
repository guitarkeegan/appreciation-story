import { describe, expect, it } from "vitest";
import { measureTempo, summarizeTempo, type TempoReadingRules } from "./tempo";

const rules: TempoReadingRules = { minGaps: 4, ignoreGapOverMedian: 1.6, ignoreGapUnderMedian: 0.6 };

describe("measuring a tempo from tapping along", () => {
  const taps = (gaps: number[]) =>
    gaps.reduce<number[]>((times, gap) => [...times, times[times.length - 1]! + gap], [1000]);

  it("reads the tempo from the gaps between taps", () => {
    expect(measureTempo(taps([500, 500, 500, 500, 500]), rules)).toBeCloseTo(120);
  });

  it("leaves out a missed beat and a doubled tap", () => {
    expect(measureTempo(taps([500, 500, 1000, 500, 250, 500, 500]), rules)).toBeCloseTo(120);
  });

  it("gives nothing from too few taps", () => {
    expect(measureTempo([], rules)).toBeUndefined();
    expect(measureTempo(taps([500, 500, 500]), rules)).toBeUndefined();
  });

  it("gives the average and the spread of several readings", () => {
    expect(summarizeTempo([120.44, 122.61, 121.2])).toEqual({ bpm: 121.4, lowest: 120.4, highest: 122.6, readings: 3 });
    expect(summarizeTempo([])).toBeUndefined();
  });
});
