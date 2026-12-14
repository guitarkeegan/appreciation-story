/**
 * An "Orchestra night" result as it travels in a results link, and how it is
 * read back. The link holds the student's instrument, the paths they played,
 * the looseness they chose and the seed of the players, so the result page
 * replays what the student heard. Short keys keep the link short.
 */
import { findLesson, type PlayItLesson } from "../../foundation/lesson";
import { assignmentCode } from "../../foundation/lesson-link";
import type { ResultEnvelope } from "../../foundation/result-link";
import { choiceWords, fitsLesson, type Instrument } from "./instrument";
import { decodePath, type Path, type PathShape } from "./path";
import type { TakeKind, TakeShape } from "./rules";

/** One part: a path, the instrument it was played on, and the kind of take it was. */
export interface StoredPart {
  /** Which of the result's instruments played it, counted from 0. */
  i: number;
  /** "f" for the free take, "c" for the climb. */
  k: "f" | "c";
  /** The path, as path.ts packs it. */
  d: string;
  /** Present when a climb ended a little short of the top. */
  short?: 1;
}

export interface PlayItDetail {
  /** The take the paths were played in: tempo, beats per bar, bars, pitches kept per bar, sound slots per bar. */
  tk: [number, number, number, number, number];
  /** The instruments. A part names the one it was played on. */
  i: Instrument[];
  /**
   * The parts, as a list, so a later activity can add parts to a result
   * without a new format.
   */
  p: StoredPart[];
  /** The looseness the student left the dial at, from 0 (tight) to 100 (scattered). */
  l: number;
  /** The seed of the generated players. The same seed always gives the same players. */
  s: number;
  /** Present for a result made in debug mode. */
  dbg?: 1;
}

/** Kept in browser storage, so a reload loses neither a take nor the count of takes. */
export interface Progress {
  /** The attempt code. */
  code: string;
  /** Chosen once per attempt, and kept for the result. */
  seed: number;
  /** Climbs started, including ruined ones. Practice takes are not counted. */
  takes: number;
  /** Looseness, from 0 to 100. */
  loose: number;
  /** Present once the student has made a choice. It counts as built once it has a name. */
  instrument?: Instrument;
  /** The free take, as path.ts packs it. */
  free?: string;
  /** The latest completed climb. */
  climb?: string;
  climbShort?: boolean;
  /** Seconds since 1970 of the latest completed take. */
  t?: number;
}

const KIND_KEYS: Record<TakeKind, StoredPart["k"]> = { free: "f", climb: "c" };

/** A seed for the players: a whole number from 1 to 999,999. */
export function newSeed(): number {
  return 1 + (crypto.getRandomValues(new Uint32Array(1))[0]! % 999_999);
}

export function newProgress(code: string, seed: number, lesson: PlayItLesson): Progress {
  return { code, seed, takes: 0, loose: Math.round(lesson.orchestra.looseness * 100) };
}

/**
 * What was kept in the browser, as far as it still fits the lesson. A take
 * or an instrument the lesson can no longer read is dropped, and the rest is
 * kept. Nothing when what was kept is not progress at all.
 */
export function fitProgress(stored: Progress | undefined, lesson: PlayItLesson): Progress | undefined {
  if (!stored || typeof stored.code !== "string" || typeof stored.seed !== "number") return undefined;
  const readable = (packed: string | undefined) =>
    typeof packed === "string" && decodePath(packed, lesson.take) ? packed : undefined;
  const free = readable(stored.free);
  const climb = readable(stored.climb);
  return {
    code: stored.code,
    seed: stored.seed,
    takes: Number.isInteger(stored.takes) && stored.takes > 0 ? stored.takes : 0,
    loose: typeof stored.loose === "number" ? Math.min(100, Math.max(0, Math.round(stored.loose))) : 0,
    ...(fitsLesson(stored.instrument, lesson.instrument) ? { instrument: stored.instrument } : {}),
    ...(free ? { free } : {}),
    ...(climb ? { climb, climbShort: stored.climbShort === true } : {}),
    ...((free || climb) && typeof stored.t === "number" ? { t: stored.t } : {}),
  };
}

/** Whether both takes are done: a free take and a completed climb. */
export function passed(progress: Progress): boolean {
  return Boolean(progress.instrument?.n && progress.free && progress.climb);
}

/** Undefined until both takes are done and there is a name to put on the result. */
export function toEnvelope(
  lesson: PlayItLesson,
  progress: Progress,
  debug: boolean,
  name: string,
): ResultEnvelope<PlayItDetail> | undefined {
  const { instrument, free, climb, t } = progress;
  if (!instrument?.n || !free || !climb || !t || !name) return undefined;
  const { bpm, beatsPerBar, bars, pitchPerBar, soundPerBar } = lesson.take;
  return {
    a: lesson.id,
    c: lesson.contentVersion,
    t,
    k: progress.code,
    n: progress.takes,
    w: name,
    d: {
      tk: [bpm, beatsPerBar, bars, pitchPerBar, soundPerBar],
      i: [instrument],
      p: [
        { i: 0, k: KIND_KEYS.free, d: free },
        { i: 0, k: KIND_KEYS.climb, d: climb, ...(progress.climbShort ? { short: 1 as const } : {}) },
      ],
      l: progress.loose,
      s: progress.seed,
      ...(debug ? { dbg: 1 as const } : {}),
    },
  };
}

/** One part of a result, read back. */
export interface ResultPart {
  kind: TakeKind;
  path: Path;
  instrument: Instrument;
  /** A climb that ended a little short of the top. */
  short: boolean;
}

export interface PlayResult {
  lesson: PlayItLesson;
  /** The assignment code of the lesson as it is now: all of its data. */
  code: string;
  /** The take the paths were played in. It differs from the lesson's only for a result made in debug mode. */
  shape: TakeShape & PathShape;
  /** The student's instrument: the one their first part was played on. */
  instrument: Instrument;
  /** Its choices in words, such as "Gently, Dark, Wavering". */
  instrumentWords: string;
  parts: ResultPart[];
  /** Both takes are present: a free take and a climb. */
  complete: boolean;
  /** The climb ended a little short of the top. */
  short: boolean;
  /** Climbs started, including ruined ones. */
  takes: number;
  /** Looseness, from 0 to 1. */
  looseness: number;
  seed: number;
  /** The lesson has changed since this result was made. */
  earlier: boolean;
  test: boolean;
}

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value > 0;
}

function isInstrument(value: unknown): value is Instrument {
  if (typeof value !== "object" || value === null) return false;
  const instrument = value as Partial<Record<keyof Instrument, unknown>>;
  return (
    typeof instrument.n === "string" &&
    Array.isArray(instrument.c) &&
    instrument.c.every((option) => Number.isInteger(option) && option >= 0)
  );
}

function isPart(value: unknown): value is StoredPart {
  if (typeof value !== "object" || value === null) return false;
  const part = value as Partial<Record<keyof StoredPart, unknown>>;
  return typeof part.i === "number" && (part.k === "f" || part.k === "c") && typeof part.d === "string";
}

function isDetail(detail: unknown): detail is PlayItDetail {
  if (typeof detail !== "object" || detail === null) return false;
  const d = detail as Partial<Record<keyof PlayItDetail, unknown>>;
  return (
    Array.isArray(d.tk) &&
    d.tk.length === 5 &&
    d.tk.every(isCount) &&
    Array.isArray(d.i) &&
    d.i.length > 0 &&
    d.i.every(isInstrument) &&
    Array.isArray(d.p) &&
    d.p.length > 0 &&
    d.p.every(isPart) &&
    typeof d.l === "number" &&
    typeof d.s === "number"
  );
}

/** The assignment code of a lesson built into the site. */
export function playCode(lesson: PlayItLesson): string {
  return assignmentCode(lesson);
}

/**
 * Reads a result made by this mechanic. Undefined when the result is for
 * another mechanic, for a lesson the site does not have, or is incomplete.
 */
export function readPlayResult(result: ResultEnvelope): PlayResult | undefined {
  const lesson = findLesson(result.a);
  if (lesson?.mechanic !== "play-it" || !isDetail(result.d)) return undefined;
  const detail = result.d;
  const [bpm, beatsPerBar, bars, pitchPerBar, soundPerBar] = detail.tk;
  const shape = { bpm, beatsPerBar, bars, pitchPerBar, soundPerBar };
  const parts: ResultPart[] = [];
  for (const stored of detail.p) {
    const path = decodePath(stored.d, shape);
    const instrument = detail.i[stored.i];
    if (!path || !instrument) return undefined;
    parts.push({ kind: stored.k === "f" ? "free" : "climb", path, instrument, short: stored.short === 1 });
  }
  const instrument = parts[0]!.instrument;
  const climb = parts.find((part) => part.kind === "climb");
  return {
    lesson,
    code: playCode(lesson),
    shape,
    instrument,
    instrumentWords: fitsLesson(instrument, lesson.instrument) ? choiceWords(instrument, lesson.instrument) : "",
    parts,
    complete: climb !== undefined && parts.some((part) => part.kind === "free"),
    short: climb?.short ?? false,
    takes: result.n,
    looseness: Math.min(1, Math.max(0, detail.l / 100)),
    seed: detail.s,
    earlier: result.c < lesson.contentVersion,
    test: detail.dbg === 1,
  };
}

/** A result in one line, for the result page and the grading table. */
export function verdictWords(read: Pick<PlayResult, "complete" | "short">): string {
  if (!read.complete) return "Not complete: a take is missing";
  return read.short ? "Complete: the climb ended a little short of the top" : "Complete: both takes played";
}
