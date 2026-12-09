/**
 * Measuring a tempo from tapping along. Pure logic: no screen, no clock.
 *
 * As in scoring, only the gaps between taps are used.
 */
import { gapsOf, mean } from "./scoring";

/** Which taps count towards a reading. The lesson builder keeps its own in its settings. */
export interface TempoReadingRules {
  /** Fewer steady gaps than this is too few to trust. */
  minGaps: number;
  /** A gap longer than this many times the usual one is a missed tap. */
  ignoreGapOverMedian: number;
  /** A gap shorter than this many times the usual one is a doubled tap. */
  ignoreGapUnderMedian: number;
}

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
}

/**
 * The tempo of one run of tapping along, in beats per minute. A gap far from
 * the usual one is a missed or doubled tap and is left out. Undefined when
 * there are too few steady taps to trust.
 */
export function measureTempo(tapTimesMs: readonly number[], rules: TempoReadingRules): number | undefined {
  const gaps = gapsOf(tapTimesMs);
  if (gaps.length < rules.minGaps) return undefined;
  const usual = median(gaps);
  const steady = gaps.filter(
    (gap) => gap < usual * rules.ignoreGapOverMedian && gap > usual * rules.ignoreGapUnderMedian,
  );
  return steady.length >= rules.minGaps ? 60_000 / mean(steady) : undefined;
}

export interface TempoSummary {
  /** The average of the readings, to one decimal place. */
  bpm: number;
  lowest: number;
  highest: number;
  readings: number;
}

/** Several readings as one tempo and its spread. Undefined with no readings. */
export function summarizeTempo(readings: readonly number[]): TempoSummary | undefined {
  if (readings.length === 0) return undefined;
  const round = (value: number) => Math.round(value * 10) / 10;
  return {
    bpm: round(mean(readings)),
    lowest: round(Math.min(...readings)),
    highest: round(Math.max(...readings)),
    readings: readings.length,
  };
}
