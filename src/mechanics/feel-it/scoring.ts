/**
 * Scoring for the "Feel it" mechanic. Pure logic: no screen, no clock.
 *
 * Only the gaps between taps are used. No tap is compared with a clock or a
 * recording, so device and headphone delay cannot affect a score.
 */
import type { FeelItLesson } from "../../foundation/lesson";

export type TakeShape = Pick<FeelItLesson["take"], "targetBpm" | "beatsPerBar" | "bars">;
export type ScoreRules = FeelItLesson["scores"];
export type RuinRules = FeelItLesson["ruin"];

/** How close the average tempo was: right on, near (still passing), or far. */
export type TempoBand = "on" | "near" | "far";

export interface TakeScore {
  /** Average tempo of the take, in beats per minute. */
  avgBpm: number;
  /** Signed: negative is slower than the target. */
  tempoErrorPct: number;
  tempoBand: TempoBand;
  /** Tap-to-tap wobble as a percentage of the student's own average beat. */
  steadinessPct: number;
  steadinessKey: string;
  /** Last bar's tempo against the first bar's. Positive means sped up. */
  driftPct: number;
  barBpm: number[];
  passed: boolean;
}

export type RuinReason = "missed" | "doubled" | "left";

export function beatMs(bpm: number): number {
  return 60_000 / bpm;
}

export function tapsNeeded(take: TakeShape): number {
  return take.bars * take.beatsPerBar;
}

export function gapsOf(taps: readonly number[]): number[] {
  const gaps: number[] = [];
  for (let i = 1; i < taps.length; i++) {
    gaps.push(taps[i]! - taps[i - 1]!);
  }
  return gaps;
}

export function mean(values: readonly number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

/**
 * Steadiness measures how much each gap differs from the one before it, so a
 * smooth speed-up or slow-down is left to the drift score and not counted
 * twice. It is the root-mean-square of those differences divided by √2, which
 * for random wobble equals the ordinary spread of the gaps.
 */
export function steadinessPct(gaps: readonly number[]): number {
  if (gaps.length < 2) return 0;
  let sumSquares = 0;
  for (let i = 1; i < gaps.length; i++) {
    sumSquares += (gaps[i]! - gaps[i - 1]!) ** 2;
  }
  const rms = Math.sqrt(sumSquares / (gaps.length - 1));
  return (rms / Math.SQRT2 / mean(gaps)) * 100;
}

/**
 * Tempo of each bar. A bar owns the gaps that start on its taps, so the last
 * bar has one gap fewer than the others.
 */
export function barTempos(gaps: readonly number[], take: TakeShape): number[] {
  const tempos: number[] = [];
  for (let bar = 0; bar < take.bars; bar++) {
    const barGaps = gaps.slice(bar * take.beatsPerBar, (bar + 1) * take.beatsPerBar);
    if (barGaps.length > 0) tempos.push(60_000 / mean(barGaps));
  }
  return tempos;
}

export function steadinessKeyFor(pct: number, rules: ScoreRules["steadiness"]): string {
  for (const band of rules.bands) {
    if (band.underPct === undefined || pct < band.underPct) return band.key;
  }
  return rules.bands[rules.bands.length - 1]!.key;
}

export function tempoBandFor(errorPct: number, rules: ScoreRules["tempo"]): TempoBand {
  const size = Math.abs(errorPct);
  if (size <= rules.rightOnWithinPct) return "on";
  if (size <= rules.passWithinPct) return "near";
  return "far";
}

/** Scores a completed take from the times of its taps, in milliseconds. */
export function scoreTake(taps: readonly number[], take: TakeShape, rules: ScoreRules): TakeScore {
  if (taps.length !== tapsNeeded(take)) {
    throw new Error(`A take needs ${tapsNeeded(take)} taps, got ${taps.length}`);
  }
  const gaps = gapsOf(taps);
  const avgBpm = 60_000 / mean(gaps);
  const tempoErrorPct = ((avgBpm - take.targetBpm) / take.targetBpm) * 100;
  const tempoBand = tempoBandFor(tempoErrorPct, rules.tempo);
  const steadiness = steadinessPct(gaps);
  const steadinessKey = steadinessKeyFor(steadiness, rules.steadiness);
  const barBpm = barTempos(gaps, take);
  const firstBar = barBpm[0]!;
  const lastBar = barBpm[barBpm.length - 1]!;
  return {
    avgBpm,
    tempoErrorPct,
    tempoBand,
    steadinessPct: steadiness,
    steadinessKey,
    driftPct: ((lastBar - firstBar) / firstBar) * 100,
    barBpm,
    passed: tempoBand !== "far" && steadinessKey === rules.steadiness.passKey,
  };
}

/** A gap far from the target beat means a beat was missed or tapped twice. */
export function checkGap(gapMs: number, targetBpm: number, rules: RuinRules): RuinReason | null {
  const beat = beatMs(targetBpm);
  if (gapMs > rules.missedOverBeats * beat) return "missed";
  if (gapMs < rules.doubledUnderBeats * beat) return "doubled";
  return null;
}

/** The latest moment the next tap may arrive before a beat counts as missed. */
export function missedDeadline(lastTapMs: number, targetBpm: number, rules: RuinRules): number {
  return lastTapMs + rules.missedOverBeats * beatMs(targetBpm);
}

/** Ranks takes for "best": a passing take wins, then the steadier one. */
export function isBetter(
  candidate: Pick<TakeScore, "passed" | "steadinessPct">,
  current: Pick<TakeScore, "passed" | "steadinessPct">,
): boolean {
  if (candidate.passed !== current.passed) return candidate.passed;
  return candidate.steadinessPct < current.steadinessPct;
}
