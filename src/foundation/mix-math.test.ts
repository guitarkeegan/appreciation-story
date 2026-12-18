import { describe, expect, it } from "vitest";
import { dbToGain, evenGain, gainToDb, mixPower, overlapOf } from "./mix-math";

const tone = (hz: number, phase = 0) =>
  Float32Array.from({ length: 8000 }, (_, at) => Math.sin((2 * Math.PI * hz * at) / 8000 + phase));

describe("decibels", () => {
  it("turns 0 dB into no change and 6 dB into about double", () => {
    expect(dbToGain(0)).toBe(1);
    expect(dbToGain(6)).toBeCloseTo(1.995, 3);
    expect(gainToDb(dbToGain(-13.5))).toBeCloseTo(-13.5, 9);
  });
});

describe("the loudness of a mix", () => {
  const tracks = [tone(110), tone(330), tone(110, Math.PI)];
  const overlap = overlapOf(tracks, 1);

  it("matches the power of the sound mixed sample by sample", () => {
    const gains = [0.5, 1.5, 0.2];
    let sum = 0;
    for (let at = 0; at < 8000; at++) {
      const sample = gains.reduce((mixed, gain, index) => mixed + gain * tracks[index]![at]!, 0);
      sum += sample * sample;
    }
    expect(mixPower(gains, overlap)).toBeCloseTo(sum / 8000, 6);
  });

  it("knows that two tracks can cancel", () => {
    // The third track is the first turned upside down.
    expect(mixPower([1, 0, 1], overlap)).toBeCloseTo(0, 6);
  });

  it("brings two different balances to the same loudness", () => {
    const quiet = [0.1, 0.05, 0];
    const loud = [2, 0.3, 0];
    const powerOf = (gains: number[]) => mixPower(gains, overlap) * evenGain(gains, overlap, 0.1) ** 2;
    expect(Math.sqrt(powerOf(quiet))).toBeCloseTo(0.1, 6);
    expect(Math.sqrt(powerOf(loud))).toBeCloseTo(0.1, 6);
  });

  it("leaves a silent mix alone", () => {
    expect(evenGain([0, 0, 0], overlap, 0.1)).toBe(1);
  });
});
