/**
 * The lesson builder's working copy of a lesson, and the logic around it.
 * Pure: no screen, no clock, no storage.
 *
 * A draft holds what the teacher has typed, as text, so a half-typed number
 * is kept as it is. It becomes a lesson's settings only when it is checked.
 */
import { gapsOf } from "../scoring";
import { DEFAULTS, readSpec, type FeelItSpec, type FieldError, type LinkedSpec, type SpecResult } from "../spec";
import settings from "./builder-settings.json";

export interface Draft {
  /** Whatever the teacher pasted: a YouTube link or a video ID. */
  video: string;
  startSec: string;
  stopSec: string;
  targetBpm: string;
  beatsPerBar: string;
  bars: string;
  title: string;
  /** One paragraph per line. Empty means the format's default intro. */
  intro: string;
  passWithinPct: string;
  steadyUnderPct: string;
  wobblyUnderPct: string;
}

export function blankDraft(): Draft {
  return {
    video: "",
    startSec: String(DEFAULTS.video.startSec),
    stopSec: "",
    targetBpm: "",
    beatsPerBar: String(DEFAULTS.take.beatsPerBar),
    bars: String(DEFAULTS.take.bars),
    title: "",
    intro: "",
    passWithinPct: String(DEFAULTS.scoring.passWithinPct),
    steadyUnderPct: String(DEFAULTS.scoring.steadyUnderPct),
    wobblyUnderPct: String(DEFAULTS.scoring.wobblyUnderPct),
  };
}

function sameIntro(intro: readonly string[]): boolean {
  return JSON.stringify(intro) === JSON.stringify(DEFAULTS.intro);
}

export function draftFromSpec(spec: FeelItSpec): Draft {
  return {
    video: spec.video.id,
    startSec: String(spec.video.startSec),
    stopSec: String(spec.video.stopSec),
    targetBpm: String(spec.take.targetBpm),
    beatsPerBar: String(spec.take.beatsPerBar),
    bars: String(spec.take.bars),
    title: spec.title,
    intro: sameIntro(spec.intro) ? "" : spec.intro.join("\n"),
    passWithinPct: String(spec.scoring.passWithinPct),
    steadyUnderPct: String(spec.scoring.steadyUnderPct),
    wobblyUnderPct: String(spec.scoring.wobblyUnderPct),
  };
}

/** Unfinished work as it is kept in the browser. */
export interface SavedDraft {
  draft: Draft;
  /** The setup link the draft was opened from, after "l=", if it was. */
  from?: string;
}

/** Where the builder starts. */
export interface BuilderStart extends SavedDraft {
  /** The address held a lesson that could not be read. */
  unreadable: boolean;
}

/** Whatever was in storage, as a draft: only text, and no missing parts. */
function repaired(saved: unknown): SavedDraft | undefined {
  if (typeof saved !== "object" || saved === null) return undefined;
  const { draft, from } = saved as { draft?: unknown; from?: unknown };
  if (typeof draft !== "object" || draft === null) return undefined;
  const blank = blankDraft();
  for (const key of Object.keys(blank) as (keyof Draft)[]) {
    const value = (draft as Record<string, unknown>)[key];
    if (typeof value === "string") blank[key] = value;
  }
  return { draft: blank, ...(typeof from === "string" ? { from } : {}) };
}

/**
 * Chooses what the builder opens with: the lesson in the address, or the
 * unfinished work kept in the browser. Work that was started from the same
 * link wins over the link, so a reload loses nothing.
 *
 * `saved` is the work kept for a lesson opened from a link when the address
 * holds one, and the work kept for a lesson started from nothing otherwise.
 */
export function startFrom(linked: LinkedSpec, encoded: string | null, saved: unknown): BuilderStart {
  const kept = repaired(saved);
  if (linked.ok && encoded) {
    if (kept?.from === encoded) return { ...kept, unreadable: false };
    return { draft: draftFromSpec(linked.spec), from: encoded, unreadable: false };
  }
  const unreadable = !linked.ok && linked.reason !== "missing";
  // Work that belongs to some other link is not opened under this address.
  const usable = kept && kept.from === undefined ? kept : undefined;
  return { draft: usable?.draft ?? blankDraft(), unreadable };
}

const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
const YOUTUBE_HOSTS = /^(www\.|m\.|music\.)?(youtube\.com|youtube-nocookie\.com)$/;
const ID_IN_PATH = /^\/(embed|shorts|live|v)\/([^/?#]+)/;

/** The video ID in a pasted YouTube link, or a bare ID. Undefined if there is none. */
export function parseVideoId(pasted: string): string | undefined {
  const text = pasted.trim();
  if (VIDEO_ID.test(text)) return text;
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return undefined;
  }
  let id: string | null | undefined;
  if (url.hostname === "youtu.be") id = url.pathname.slice(1).split("/")[0];
  else if (YOUTUBE_HOSTS.test(url.hostname)) id = url.searchParams.get("v") ?? ID_IN_PATH.exec(url.pathname)?.[2];
  return id && VIDEO_ID.test(id) ? id : undefined;
}

/** A typed number. Empty is "not given"; anything unreadable is kept, so the check names it. */
function typedNumber(text: string): number | string | undefined {
  const trimmed = text.trim();
  if (trimmed === "") return undefined;
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : trimmed;
}

/** The draft as the JSON a lesson link or an agent would supply. */
export function draftToBody(draft: Draft): object {
  const intro = draft.intro
    .split(/\n+/)
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => paragraph !== "");
  return {
    mechanic: "feel-it",
    title: draft.title,
    ...(intro.length > 0 ? { intro } : {}),
    video: {
      id: parseVideoId(draft.video) ?? (draft.video.trim() === "" ? undefined : draft.video.trim()),
      startSec: typedNumber(draft.startSec),
      stopSec: typedNumber(draft.stopSec),
    },
    take: {
      targetBpm: typedNumber(draft.targetBpm),
      beatsPerBar: typedNumber(draft.beatsPerBar),
      bars: typedNumber(draft.bars),
    },
    scoring: {
      passWithinPct: typedNumber(draft.passWithinPct),
      steadyUnderPct: typedNumber(draft.steadyUnderPct),
      wobblyUnderPct: typedNumber(draft.wobblyUnderPct),
    },
  };
}

export function checkDraft(draft: Draft): SpecResult {
  return readSpec(draftToBody(draft));
}

/** The builder's steps, in order. */
export const STEPS = ["video", "clip", "tempo", "words", "try", "share"] as const;
export type Step = (typeof STEPS)[number];

/** What each setting is called on screen, and the step that sets it. */
const FIELDS: Record<string, { label: string; step: Step }> = {
  "video.id": { label: "The video", step: "video" },
  "video.startSec": { label: "The start time", step: "clip" },
  "video.stopSec": { label: "The stop time", step: "clip" },
  "take.targetBpm": { label: "The target tempo", step: "tempo" },
  "take.beatsPerBar": { label: "Beats in a bar", step: "tempo" },
  "take.bars": { label: "Bars tapped alone", step: "tempo" },
  title: { label: "The title", step: "words" },
  intro: { label: "The intro", step: "words" },
  "scoring.passWithinPct": { label: "The tempo pass mark", step: "words" },
  "scoring.steadyUnderPct": { label: "The Steady limit", step: "words" },
  "scoring.wobblyUnderPct": { label: "The Wobbly limit", step: "words" },
};

export interface Problem {
  step: Step;
  /** A sentence for a teacher, with no JSON names in it. */
  words: string;
}

/** A failed check in a teacher's words, placed on the step that fixes it. */
export function problemOf(error: FieldError): Problem {
  const known = FIELDS[error.field];
  let message = error.message;
  for (const [field, { label }] of Object.entries(FIELDS)) {
    message = message.replaceAll(field, label.charAt(0).toLowerCase() + label.slice(1));
  }
  if (error.field === "video.id") message = error.missing ? "is not chosen yet" : "is not a YouTube link";
  return { step: known?.step ?? "words", words: `${known?.label ?? error.field} ${message}.` };
}

export function problemsOf(result: SpecResult): Problem[] {
  return result.ok ? [] : result.errors.map(problemOf);
}

function mean(values: readonly number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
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
export function measureTempo(tapTimesMs: readonly number[]): number | undefined {
  const rules = settings.tempoReading;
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
