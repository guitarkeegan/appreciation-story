/**
 * The compact form of a take that travels in a results link and is kept in
 * browser storage between takes. Short keys keep the link short.
 */
import { round1, type ResultEnvelope } from "../../foundation/result-link";
import type { FeelItLesson } from "../../foundation/lesson";
import type { TakeScore, TempoBand } from "./scoring";

export type LeadIn = "song" | "click";

export interface TakeSummary {
  /** Average tempo, beats per minute. */
  b: number;
  /** Steadiness, percent. */
  s: number;
  /** Drift, percent. Positive means sped up. */
  d: number;
  /** Passed: 1 or 0. */
  p: 0 | 1;
  /** Steadiness band key from the lesson data. */
  sk: string;
  tb: TempoBand;
  /** What the student tapped along with before going solo. */
  m: LeadIn;
  /** Tempo of each bar. Kept for the best take only, to redraw the chart. */
  bars?: number[];
}

export interface FeelItDetail {
  /** Target tempo, beats per minute. */
  bpm: number;
  /** Beats per bar. */
  bb: number;
  best: TakeSummary;
  first: TakeSummary;
  /** Present when thresholds were overridden in debug mode. */
  dbg?: 1;
}

/** Kept in browser storage so a page reload does not reset the take count. */
export interface Progress {
  code: string;
  takes: number;
  /** Seconds since 1970 of the latest completed take. */
  t?: number;
  first?: TakeSummary;
  best?: TakeSummary;
}

export function summarize(score: TakeScore, leadIn: LeadIn): TakeSummary {
  return {
    b: round1(score.avgBpm),
    s: round1(score.steadinessPct),
    d: round1(score.driftPct),
    p: score.passed ? 1 : 0,
    sk: score.steadinessKey,
    tb: score.tempoBand,
    m: leadIn,
    bars: score.barBpm.map(round1),
  };
}

export function toEnvelope(
  lesson: FeelItLesson,
  progress: Progress,
  debug: boolean,
  name: string,
  /** For a teacher-made lesson, its settings as they sit in its lesson link. */
  settings?: object,
): ResultEnvelope<FeelItDetail> | undefined {
  if (!progress.best || !progress.first || !progress.t || !name) return undefined;
  const { bars: _unused, ...first } = progress.first;
  return {
    a: lesson.id,
    c: lesson.contentVersion,
    t: progress.t,
    k: progress.code,
    n: progress.takes,
    w: name,
    ...(settings ? { l: settings } : {}),
    d: {
      bpm: lesson.take.targetBpm,
      bb: lesson.take.beatsPerBar,
      best: progress.best,
      first,
      ...(debug ? { dbg: 1 as const } : {}),
    },
  };
}
