import { describe, expect, it } from "vitest";
import lesson from "../../lessons/week-1/find-the-tempo.json";
import {
  barTempos,
  beatMs,
  checkGap,
  gapsOf,
  isBetter,
  missedDeadline,
  scoreTake,
  steadinessKeyFor,
  steadinessPct,
  tapsNeeded,
  tempoBandFor,
} from "./scoring";

const take = { targetBpm: 120, beatsPerBar: 3, bars: 4 };
const rules = lesson.scores;
const ruin = lesson.ruin;

/** Tap times built from a list of gaps. */
function tapsFrom(gaps: number[], start = 1000): number[] {
  const taps = [start];
  for (const gap of gaps) taps.push(taps[taps.length - 1]! + gap);
  return taps;
}

/** A take at an even tempo. */
function evenTake(bpm: number): number[] {
  return tapsFrom(Array(tapsNeeded(take) - 1).fill(beatMs(bpm)));
}

/** A take whose gaps alternate long and short around the target beat. */
function wobblyTake(spreadMs: number): number[] {
  const beat = beatMs(take.targetBpm);
  return tapsFrom(Array.from({ length: tapsNeeded(take) - 1 }, (_, i) => beat + (i % 2 === 0 ? spreadMs : -spreadMs)));
}

describe("the lesson data", () => {
  it("asks for 12 taps: 4 bars of 3", () => {
    expect(tapsNeeded(lesson.take)).toBe(12);
  });

  it("orders the steadiness bands from strictest to loosest", () => {
    const limits = lesson.scores.steadiness.bands.map((band) => band.underPct ?? Infinity);
    expect(limits).toEqual([...limits].sort((a, b) => a - b));
    expect(limits[limits.length - 1]).toBe(Infinity);
  });
});

describe("tempo", () => {
  it("is the average of the gaps, not compared with any clock", () => {
    const early = scoreTake(evenTake(120), take, rules);
    const late = scoreTake(
      evenTake(120).map((t) => t + 5000),
      take,
      rules,
    );
    expect(early.avgBpm).toBeCloseTo(120);
    expect(late).toEqual(early);
  });

  it("reports how far off the target it was, with a sign", () => {
    expect(scoreTake(evenTake(114), take, rules).tempoErrorPct).toBeCloseTo(-5);
    expect(scoreTake(evenTake(126), take, rules).tempoErrorPct).toBeCloseTo(5);
  });

  it("is right on within 2%, near within 5%, and far beyond that", () => {
    expect(tempoBandFor(0, rules.tempo)).toBe("on");
    expect(tempoBandFor(-2, rules.tempo)).toBe("on");
    expect(tempoBandFor(2.1, rules.tempo)).toBe("near");
    expect(tempoBandFor(-5, rules.tempo)).toBe("near");
    expect(tempoBandFor(5.1, rules.tempo)).toBe("far");
    expect(tempoBandFor(-9, rules.tempo)).toBe("far");
  });
});

describe("steadiness", () => {
  it("is zero for perfectly even taps", () => {
    expect(steadinessPct(gapsOf(evenTake(120)))).toBeCloseTo(0);
  });

  it("ignores a smooth speed-up, which the drift score covers", () => {
    const gaps = Array.from({ length: 11 }, (_, i) => 500 - i * 2);
    expect(steadinessPct(gaps)).toBeLessThan(0.5);
  });

  it("grows with tap-to-tap wobble", () => {
    const small = steadinessPct(gapsOf(wobblyTake(5)));
    const large = steadinessPct(gapsOf(wobblyTake(20)));
    expect(large).toBeGreaterThan(small * 3);
  });

  it("is a percentage of the student's own beat, not the target", () => {
    const gaps = [400, 420, 400, 420, 400];
    const doubled = gaps.map((gap) => gap * 2);
    expect(steadinessPct(doubled)).toBeCloseTo(steadinessPct(gaps));
  });

  it("is Steady under 8%, Wobbly from 8% to 12%, Inconsistent above 12%", () => {
    expect(steadinessKeyFor(0, rules.steadiness)).toBe("steady");
    expect(steadinessKeyFor(7.9, rules.steadiness)).toBe("steady");
    expect(steadinessKeyFor(8, rules.steadiness)).toBe("wobbly");
    expect(steadinessKeyFor(11.9, rules.steadiness)).toBe("wobbly");
    expect(steadinessKeyFor(12, rules.steadiness)).toBe("inconsistent");
    expect(steadinessKeyFor(30, rules.steadiness)).toBe("inconsistent");
  });
});

describe("bars and drift", () => {
  it("gives one tempo per bar, with one gap fewer in the last bar", () => {
    const gaps = [500, 500, 500, 400, 400, 400, 600, 600, 600, 300, 300];
    const tempos = barTempos(gaps, take);
    expect(tempos).toHaveLength(4);
    expect(tempos[0]).toBeCloseTo(120);
    expect(tempos[1]).toBeCloseTo(150);
    expect(tempos[2]).toBeCloseTo(100);
    expect(tempos[3]).toBeCloseTo(200);
  });

  it("compares the last bar with the first", () => {
    const spedUp = tapsFrom([500, 500, 500, 490, 490, 490, 480, 480, 480, 470, 470]);
    const score = scoreTake(spedUp, take, rules);
    expect(score.driftPct).toBeCloseTo((500 / 470 - 1) * 100);
    expect(score.driftPct).toBeGreaterThan(0);
  });

  it("is negative when the student slowed down", () => {
    const slowed = tapsFrom([500, 500, 500, 510, 510, 510, 520, 520, 520, 530, 530]);
    expect(scoreTake(slowed, take, rules).driftPct).toBeLessThan(0);
  });
});

describe("passing", () => {
  it("passes the instructor's own take from the first play-test", () => {
    // Tapped on a laptop keyboard on Dec 6, 2026 and judged "totally
    // acceptable". It measured 5.2%, which the first threshold of 4% failed.
    const gaps = [463, 466, 476, 443, 468, 497, 424, 449, 461, 426, 464];
    const score = scoreTake(tapsFrom(gaps), { targetBpm: 130, beatsPerBar: 3, bars: 4 }, rules);
    expect(score.steadinessPct).toBeCloseTo(5.2, 1);
    expect(score.passed).toBe(true);
  });

  it("passes takes that hold the tempo of the song's introduction", () => {
    // Three takes by the instructor on Dec 6, 2026, tapping from the start of
    // the song. Tapping along measured about 121 bpm each time. Two of them
    // failed against the earlier target of 131.
    const takes = [
      [510, 471, 489, 492, 504, 502, 476, 454, 474, 478, 513],
      [497, 490, 488, 488, 466, 461, 490, 444, 488, 453, 484],
      [477, 508, 498, 465, 513, 497, 486, 474, 488, 506, 492],
    ];
    for (const gaps of takes) {
      expect(scoreTake(tapsFrom(gaps), lesson.take, rules).passed).toBe(true);
    }
  });

  it("fails a take rushed on purpose", () => {
    const gaps = [391, 384, 374, 358, 375, 385, 377, 359, 377, 361, 362];
    const score = scoreTake(tapsFrom(gaps), lesson.take, rules);
    expect(score.tempoBand).toBe("far");
    expect(score.passed).toBe(false);
  });

  it("passes a take that is on tempo and steady", () => {
    expect(scoreTake(evenTake(120), take, rules).passed).toBe(true);
    expect(scoreTake(evenTake(125), take, rules).passed).toBe(true);
  });

  it("fails a steady take that is more than 5% off the tempo", () => {
    const score = scoreTake(evenTake(110), take, rules);
    expect(score.steadinessKey).toBe("steady");
    expect(score.passed).toBe(false);
  });

  it("fails an on-tempo take that is not steady", () => {
    const score = scoreTake(wobblyTake(40), take, rules);
    expect(score.tempoBand).not.toBe("far");
    expect(score.steadinessKey).not.toBe("steady");
    expect(score.passed).toBe(false);
  });

  it("refuses to score a take with the wrong number of taps", () => {
    expect(() => scoreTake(evenTake(120).slice(1), take, rules)).toThrow();
  });
});

describe("a ruined take", () => {
  const beat = beatMs(120);

  it("is ruined by a gap longer than 1.6 beats", () => {
    expect(checkGap(beat * 1.61, 120, ruin)).toBe("missed");
    expect(checkGap(beat * 1.59, 120, ruin)).toBeNull();
  });

  it("is ruined by a gap shorter than 0.6 beats", () => {
    expect(checkGap(beat * 0.59, 120, ruin)).toBe("doubled");
    expect(checkGap(beat * 0.61, 120, ruin)).toBeNull();
  });

  it("allows an ordinary beat", () => {
    expect(checkGap(beat, 120, ruin)).toBeNull();
  });

  it("sets the missed-beat deadline 1.6 beats after the last tap", () => {
    expect(missedDeadline(1000, 120, ruin)).toBeCloseTo(1000 + beat * 1.6);
  });
});

describe("the best take", () => {
  it("prefers a passing take over a steadier failing one", () => {
    expect(isBetter({ passed: true, steadinessPct: 3.5 }, { passed: false, steadinessPct: 1 })).toBe(true);
    expect(isBetter({ passed: false, steadinessPct: 1 }, { passed: true, steadinessPct: 3.5 })).toBe(false);
  });

  it("otherwise prefers the steadier take", () => {
    expect(isBetter({ passed: true, steadinessPct: 2 }, { passed: true, steadinessPct: 3 })).toBe(true);
    expect(isBetter({ passed: true, steadinessPct: 3 }, { passed: true, steadinessPct: 3 })).toBe(false);
  });
});
