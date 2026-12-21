/**
 * A bounce as it travels in a results link, and how it is read back.
 *
 * The link keeps the mix itself, so the result page can play it: the four
 * faders as they were bounced, the one fader of the bounce, and the new
 * parts. It also keeps the path the student took and their two answers.
 * Short keys keep the link short.
 */
import { findLesson, type BounceLesson } from "../../foundation/lesson";
import { assignmentCode } from "../../foundation/lesson-link";
import { round1, type ResultEnvelope } from "../../foundation/result-link";
import { cleanWritten, mixOf, type BounceMix, type BouncePath, type BounceProgress } from "./bouncing";

export interface BounceDetail {
  /** The four faders, in decibels, in fader order. */
  b: number[];
  /** The one fader of the bounced mix. */
  g: number;
  /** What is on each freed track: a place on the shelf, or -1 for nothing. */
  o: number[];
  /** The level of each freed track. */
  ol: number[];
  /** The track the band asked for. */
  r: number;
  /** The path taken: "b" went back, "l" lived with it. Absent until the choice is made. */
  p?: "b" | "l";
  /** The multiple-choice question was right the first time: 1 or 0. Absent until it is answered. */
  q?: 0 | 1;
  /** The written answer. */
  a: string;
  /** Both questions are answered: 1 or 0. */
  ok: 0 | 1;
  /** Present for a result made in debug mode. */
  dbg?: 1;
}

const PATH_KEYS = { back: "b", live: "l" } as const;

/** Undefined until the tape has been bounced and there is a name to put on the result. */
export function toEnvelope(
  lesson: BounceLesson,
  progress: BounceProgress,
  debug: boolean,
  name: string,
): ResultEnvelope<BounceDetail> | undefined {
  if (progress.bounces === 0 || progress.asked === undefined || !progress.t || !name) return undefined;
  return {
    a: lesson.id,
    c: progress.version ?? lesson.contentVersion,
    t: progress.t,
    k: progress.code,
    n: progress.tries,
    w: name,
    d: {
      b: progress.levels.map(round1),
      g: round1(progress.trackOne),
      o: progress.overdubs.map((extra) => extra ?? -1),
      ol: progress.overdubLevels.map(round1),
      r: progress.asked,
      ...(progress.path ? { p: PATH_KEYS[progress.path] } : {}),
      ...(progress.firstRight === undefined ? {} : { q: progress.firstRight ? (1 as const) : (0 as const) }),
      a: cleanWritten(lesson, progress.written),
      ok: progress.step === "done" ? 1 : 0,
      ...(debug ? { dbg: 1 as const } : {}),
    },
  };
}

export interface BounceResult {
  lesson: BounceLesson;
  /** The assignment code of the lesson as it is now: all of its data. */
  code: string;
  complete: boolean;
  path?: BouncePath;
  /** Absent until the multiple-choice question is answered. */
  firstRight?: boolean;
  tries: number;
  written: string;
  /** The name of the instrument the band asked for. */
  asked: string;
  /** Each new part and the track it is on, such as "Track 2: Second voice". */
  overdubs: string[];
  /** The mix as the student left it, for the tape machine. */
  mix: BounceMix;
  /** The lesson has changed since this result was made. */
  earlier: boolean;
  test: boolean;
}

function isDetail(detail: unknown): detail is BounceDetail {
  if (typeof detail !== "object" || detail === null) return false;
  const d = detail as Partial<Record<keyof BounceDetail, unknown>>;
  const levels = (value: unknown) => Array.isArray(value) && value.every((level) => typeof level === "number");
  return (
    levels(d.b) &&
    levels(d.o) &&
    levels(d.ol) &&
    (d.o as number[]).length === (d.ol as number[]).length &&
    typeof d.g === "number" &&
    typeof d.r === "number" &&
    typeof d.a === "string"
  );
}

/**
 * Reads a result made by a bounce lesson. Undefined when the result is for
 * another kind of lesson, for a lesson the site does not have, or is incomplete.
 */
export function readBounceResult(result: ResultEnvelope): BounceResult | undefined {
  const lesson = findLesson(result.a);
  if (lesson?.mechanic !== "make-it" || lesson.kind !== "bounce" || !isDetail(result.d)) return undefined;
  const d = result.d;
  if (d.b.length !== lesson.tracks.length) return undefined;
  // A part the lesson no longer has counts as an empty track.
  const overdubs = d.o.map((extra) => (lesson.extras[extra] ? extra : null));
  return {
    lesson,
    code: assignmentCode(lesson),
    complete: d.ok === 1,
    path: d.p === "b" ? "back" : d.p === "l" ? "live" : undefined,
    firstRight: d.q === undefined ? undefined : d.q === 1,
    tries: result.n,
    written: d.a,
    asked: lesson.tracks[d.r]?.name ?? `Track ${d.r + 1}`,
    overdubs: overdubs.flatMap((extra, slot) =>
      extra === null ? [] : [`Track ${slot + 2}: ${lesson.extras[extra]!.name}`],
    ),
    mix: mixOf(lesson, { levels: d.b, trackOne: d.g, overdubs, overdubLevels: d.ol, bounced: true }),
    earlier: result.c < lesson.contentVersion,
    test: d.dbg === 1,
  };
}

/** A result in one line, for the result page and the grading table. */
export function bounceVerdictWords(read: Pick<BounceResult, "complete">): string {
  return read.complete ? "Complete: bounced, and both questions answered" : "Not complete: not finished yet";
}

export function pathWords(path: BouncePath | undefined): string {
  if (path === "back") return "Went back to the four tracks";
  if (path === "live") return "Lived with the mix";
  return "Had not chosen yet";
}

export function questionWords(read: Pick<BounceResult, "firstRight" | "tries">): string {
  if (read.firstRight === undefined) return "Not answered yet";
  return read.firstRight ? "Right the first time" : `Wrong the first time (${read.tries} answers)`;
}
