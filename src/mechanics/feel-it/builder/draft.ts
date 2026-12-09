/**
 * The lesson builder's working copy of a lesson, and the logic around it.
 * Pure: no screen, no clock, no storage.
 *
 * A draft holds what the teacher has typed, as text, so a half-typed number
 * is kept as it is. It becomes a lesson's settings only when it is checked.
 */
import { gapsOf } from "../scoring";
import { DEFAULTS, isFields, readSpec, VIDEO_ID, type FeelItSpec, type FieldError, type LinkedSpec, type SpecResult } from "../spec";
import { clockWords, readClock } from "../words";
import settings from "./builder-settings.json";

export interface Draft {
  /** Whatever the teacher pasted: a YouTube link or a video ID. */
  video: string;
  /** The clip's start and stop as the teacher writes a time, such as "1:05". */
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
    startSec: clockWords(DEFAULTS.video.startSec),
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
    startSec: clockWords(spec.video.startSec),
    stopSec: clockWords(spec.video.stopSec),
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

/**
 * A draft from JSON that failed its checks, so a teacher can fix it in the
 * builder: every setting that can be read as text or a number is filled in.
 */
export function draftFromBody(body: unknown): Draft {
  const draft = blankDraft();
  if (!isFields(body)) return draft;
  const group = (key: string) => (isFields(body[key]) ? body[key] : {});
  const fill = (key: keyof Draft, value: unknown) => {
    if (typeof value === "string") draft[key] = value;
    else if (typeof value === "number") draft[key] = String(value);
  };
  const [video, take, scoring] = [group("video"), group("take"), group("scoring")];
  fill("title", body.title);
  if (Array.isArray(body.intro)) fill("intro", body.intro.filter((line) => typeof line === "string").join("\n"));
  else fill("intro", body.intro);
  fill("video", video.id);
  // JSON gives a time in seconds; the builder shows it as minutes and seconds.
  const fillTime = (key: "startSec" | "stopSec", value: unknown) => {
    if (typeof value === "number" && Number.isFinite(value) && value >= 0) draft[key] = clockWords(value);
    else fill(key, value);
  };
  fillTime("startSec", video.startSec);
  fillTime("stopSec", video.stopSec);
  fill("targetBpm", take.targetBpm);
  fill("beatsPerBar", take.beatsPerBar);
  fill("bars", take.bars);
  fill("passWithinPct", scoring.passWithinPct);
  fill("steadyUnderPct", scoring.steadyUnderPct);
  fill("wobblyUnderPct", scoring.wobblyUnderPct);
  return draft;
}

/** Unfinished work as it is kept in the browser. */
export interface SavedDraft {
  draft: Draft;
  /** What the address held after "l=" when the work was opened from a link. */
  from?: string;
}

/** Where the builder starts. */
export interface BuilderStart extends SavedDraft {
  /** The lesson in the link, when it passed its checks. Changes are measured against it. */
  opened?: FeelItSpec;
  /** What failed in the lesson in the link, named as the JSON names it. */
  linkErrors?: FieldError[];
  /** The address held something that is not a lesson at all. */
  unreadable: boolean;
}

/** Whatever was in storage, as a draft: only text, and no missing parts. */
function repaired(saved: unknown): SavedDraft | undefined {
  if (!isFields(saved) || !isFields(saved.draft)) return undefined;
  const draft = blankDraft();
  for (const key of Object.keys(draft) as (keyof Draft)[]) {
    const value = saved.draft[key];
    if (typeof value === "string") draft[key] = value;
  }
  return { draft, ...(typeof saved.from === "string" ? { from: saved.from } : {}) };
}

/** The unfinished work kept in the browser: two pieces, kept apart. */
export interface KeptWork {
  /** A lesson started from nothing. */
  fresh: unknown;
  /** The lesson last opened from a link and changed. */
  linked: unknown;
}

/**
 * Chooses what the builder opens with: the lesson in the address, or the
 * unfinished work kept in the browser. Work that was started from the same
 * link wins over the link, so a reload loses nothing.
 */
export function startFrom(linked: LinkedSpec, encoded: string | null, kept: KeptWork): BuilderStart {
  if (!encoded || (!linked.ok && linked.reason !== "invalid")) {
    const fresh = repaired(kept.fresh);
    const unreadable = !linked.ok && linked.reason !== "missing";
    return { draft: fresh && fresh.from === undefined ? fresh.draft : blankDraft(), unreadable };
  }
  const resumed = repaired(kept.linked);
  const found = linked.ok ? { opened: linked.spec } : { linkErrors: linked.errors };
  const asLinked = linked.ok ? draftFromSpec(linked.spec) : draftFromBody(linked.body);
  return { draft: resumed?.from === encoded ? resumed.draft : asLinked, from: encoded, ...found, unreadable: false };
}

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

/** A typed time, in seconds. As with a number, anything unreadable is kept so the check names it. */
function typedTime(text: string): number | string | undefined {
  const trimmed = text.trim();
  if (trimmed === "") return undefined;
  return readClock(trimmed) ?? trimmed;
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
      startSec: typedTime(draft.startSec),
      stopSec: typedTime(draft.stopSec),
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
  // A teacher writes a time as minutes and seconds, never as a count of seconds.
  if (error.field === "video.startSec" || error.field === "video.stopSec") {
    if (message === "must be a number") message = "must be a time in minutes and seconds, such as 1:05";
    else if (message.startsWith("must be between")) message = "is past the longest video this site can use";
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
