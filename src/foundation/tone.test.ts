import { describe, expect, it, vi } from "vitest";
import { createToneEngine } from "./tone";

const settings = {
  room: { level: 0.6, seconds: 2.4, ownSend: 0.3 },
  seats: { count: 8, nearestM: 1.5, farthestM: 9, arcDeg: 300 },
};
const voice = { cutoffHz: 3000, vibratoCents: 0, attackSec: 0.008 };
const range = { lowMidi: 48, highMidi: 84 };
const line = { position: [0, 0.5, 1, 1], sounding: [true, true, false, true] };

// These tests run where there is no sound system at all, as in a browser that has none.
describe("the tone engine without a sound system", () => {
  it("throws nothing, whatever is asked of it", () => {
    const engine = createToneEngine(settings);
    expect(() => {
      engine.wake();
      const tone = engine.live(voice, range, 0.2);
      tone.start();
      tone.pitch(0.5);
      tone.level(0.3);
      tone.stop();
      tone.dispose();
      engine.clicks([{ atSec: 0, strong: true }], 0.1)();
      engine.play([{ line, range, voice, level: 0.2 }], { totalSec: 4 }, 0.1).stop();
      engine.stopAll();
    }).not.toThrow();
    expect(engine.running()).toBe(false);
  });

  it("still keeps time for a playback, so its drawing can be followed", () => {
    vi.useFakeTimers();
    try {
      const engine = createToneEngine(settings);
      const playback = engine.play([{ line, range, voice, level: 0.2, seat: 3 }], { totalSec: 4 }, 0.5);
      expect(playback.progress()).toBe(0);
      vi.advanceTimersByTime(500);
      expect(playback.progress()).toBe(0);
      vi.advanceTimersByTime(1000);
      expect(playback.progress()).toBeCloseTo(0.25, 6);
      vi.advanceTimersByTime(10_000);
      expect(playback.progress()).toBe(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("starts a playback part of the way through, and reports it over once stopped", () => {
    vi.useFakeTimers();
    try {
      const engine = createToneEngine(settings);
      const playback = engine.play([{ line, range, voice, level: 0.2 }], { totalSec: 4, from: 0.5 }, 0);
      expect(playback.progress()).toBe(0.5);
      vi.advanceTimersByTime(1000);
      expect(playback.progress()).toBeCloseTo(0.75, 6);
      playback.stop();
      expect(playback.progress()).toBe(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
