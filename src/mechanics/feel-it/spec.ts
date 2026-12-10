/**
 * The settings of a teacher-made "Feel it" lesson: the short list a teacher
 * can change, checked against the limits of the lesson format. Pure logic.
 *
 * A lesson link holds only the settings that differ from the format's
 * defaults, so the defaults and fixed values of a major version must never
 * change. A change to any of them is a new major version and a new file.
 */
import format from "../../formats/feel-it-v1.json";
import type { FeelItLesson } from "../../foundation/lesson";
import { assignmentCode, decodeLesson, encodeLesson } from "../../foundation/lesson-link";

export const FORMAT_MAJOR = format.major;
export const FORMAT_VERSION = format.version;
export const LIMITS = format.limits;
export const DEFAULTS = format.defaults;
/** How soon after a tap a second one is ignored, in milliseconds. */
export const TAP_DEBOUNCE_MS = format.fixed.tap.debounceMs;

/** Every setting of a lesson, with the defaults filled in. */
export interface FeelItSpec {
  mechanic: "feel-it";
  title: string;
  intro: string[];
  video: { id: string; startSec: number; stopSec: number };
  take: { targetBpm: number; beatsPerBar: number; bars: number };
  scoring: { passWithinPct: number; steadyUnderPct: number; wobblyUnderPct: number };
}

/** One setting that failed a check, named as it is written in the JSON. */
export interface FieldError {
  field: string;
  message: string;
  /** The setting was not given at all, as opposed to given wrongly. */
  missing?: true;
}

export type SpecResult = { ok: true; spec: FeelItSpec } | { ok: false; errors: FieldError[] };

type Fields = Record<string, unknown>;
interface Range {
  min: number;
  max: number;
}

/** A YouTube video ID. */
export const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
/** A title needs something to read: spaces and invisible characters do not count. */
export const READABLE = /[\p{L}\p{N}]/u;

export function isFields(value: unknown): value is Fields {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function tidy(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

/** Reads the parts of a lesson and collects every failure, not only the first. */
class Reader {
  readonly errors: FieldError[] = [];

  fail(field: string, message: string): void {
    this.errors.push({ field, message });
  }

  missing(field: string): void {
    this.errors.push({ field, message: "is required", missing: true });
  }

  /** A group of settings. A missing group is read as empty, so defaults apply. */
  group(parent: Fields, key: string, allowed: readonly string[]): Fields {
    const value = parent[key];
    if (value === undefined) return {};
    if (!isFields(value)) {
      this.fail(key, "must be a group of settings in { }");
      return {};
    }
    this.onlyKeys(value, allowed, `${key}.`);
    return value;
  }

  onlyKeys(fields: Fields, allowed: readonly string[], prefix: string): void {
    for (const key of Object.keys(fields)) {
      if (!allowed.includes(key)) this.fail(prefix + key, "is not a setting of this lesson format");
    }
  }

  /** `field` is the setting's full name, such as "take.bars". Its last part is its key in `fields`. */
  number(fields: Fields, field: string, range: Range, options: { fallback?: number; whole?: boolean } = {}): number {
    const key = field.slice(field.lastIndexOf(".") + 1);
    // Only a missing setting takes the default. A null is a mistake, and is refused below.
    const value = fields[key] === undefined ? options.fallback : fields[key];
    if (value === undefined) {
      this.missing(field);
      return NaN;
    }
    if (typeof value !== "number" || !Number.isFinite(value)) {
      this.fail(field, "must be a number");
      return NaN;
    }
    if (options.whole && !Number.isInteger(value)) this.fail(field, "must be a whole number");
    else if (value < range.min || value > range.max) {
      this.fail(field, `must be between ${range.min} and ${range.max}`);
    }
    return value;
  }
}

function readTitle(reader: Reader, value: unknown): string {
  if (typeof value !== "string" || !READABLE.test(value)) {
    reader.fail("title", "is required, and needs at least one letter or number");
    return "";
  }
  const title = tidy(value);
  if (title.length > LIMITS.titleChars) reader.fail("title", `must be at most ${LIMITS.titleChars} characters`);
  return title;
}

function readIntro(reader: Reader, value: unknown): string[] {
  if (value === undefined) return [...DEFAULTS.intro];
  if (!Array.isArray(value) || value.some((paragraph) => typeof paragraph !== "string")) {
    reader.fail("intro", "must be a list of paragraphs of text");
    return [];
  }
  const intro = (value as string[]).map(tidy).filter((paragraph) => paragraph !== "");
  // An intro with nothing in it is an intro left out.
  if (intro.length === 0) return [...DEFAULTS.intro];
  if (intro.length > LIMITS.introParagraphs) {
    reader.fail("intro", `must be at most ${LIMITS.introParagraphs} paragraphs`);
  }
  if (intro.join("").length > LIMITS.introChars) {
    reader.fail("intro", `must be at most ${LIMITS.introChars} characters in all`);
  }
  return intro;
}

function readVideo(reader: Reader, body: Fields): FeelItSpec["video"] {
  const video = reader.group(body, "video", ["id", "startSec", "stopSec"]);
  const id = video.id;
  if (id === undefined) reader.missing("video.id");
  else if (typeof id !== "string" || !VIDEO_ID.test(id)) {
    reader.fail("video.id", "must be the 11-character ID of a YouTube video");
  }
  const seconds = LIMITS.videoSec;
  const startSec = reader.number(video, "video.startSec", seconds, { fallback: DEFAULTS.video.startSec });
  const stopSec = reader.number(video, "video.stopSec", seconds);
  if (stopSec - startSec < LIMITS.clipMinSec) {
    reader.fail("video.stopSec", `must be at least ${LIMITS.clipMinSec} seconds after video.startSec`);
  }
  return { id: typeof id === "string" ? id : "", startSec, stopSec };
}

function readTake(reader: Reader, body: Fields): FeelItSpec["take"] {
  const take = reader.group(body, "take", ["targetBpm", "beatsPerBar", "bars"]);
  const targetBpm = reader.number(take, "take.targetBpm", LIMITS.targetBpm);
  const beatsPerBar = reader.number(take, "take.beatsPerBar", LIMITS.beatsPerBar, {
    fallback: DEFAULTS.take.beatsPerBar,
    whole: true,
  });
  const bars = reader.number(take, "take.bars", LIMITS.bars, { fallback: DEFAULTS.take.bars, whole: true });
  if (bars * beatsPerBar > LIMITS.scoredTapsMax) {
    reader.fail(
      "take.bars",
      `times take.beatsPerBar must be at most ${LIMITS.scoredTapsMax} taps, and is ${bars * beatsPerBar}`,
    );
  }
  return { targetBpm, beatsPerBar, bars };
}

function readScoring(reader: Reader, body: Fields): FeelItSpec["scoring"] {
  const scoring = reader.group(body, "scoring", ["passWithinPct", "steadyUnderPct", "wobblyUnderPct"]);
  const defaults = DEFAULTS.scoring;
  const passWithinPct = reader.number(scoring, "scoring.passWithinPct", LIMITS.passWithinPct, {
    fallback: defaults.passWithinPct,
  });
  const steadyUnderPct = reader.number(scoring, "scoring.steadyUnderPct", LIMITS.steadyUnderPct, {
    fallback: defaults.steadyUnderPct,
  });
  const wobblyUnderPct = reader.number(scoring, "scoring.wobblyUnderPct", LIMITS.wobblyUnderPct, {
    fallback: defaults.wobblyUnderPct,
  });
  if (wobblyUnderPct <= steadyUnderPct) {
    reader.fail("scoring.wobblyUnderPct", "must be more than scoring.steadyUnderPct");
  }
  return { passWithinPct, steadyUnderPct, wobblyUnderPct };
}

/**
 * Checks a lesson's settings and fills in the defaults. `body` is whatever
 * JSON a link or an agent supplied, so nothing about it is assumed.
 */
export function readSpec(body: unknown): SpecResult {
  const reader = new Reader();
  if (!isFields(body)) {
    return { ok: false, errors: [{ field: "lesson", message: "must be a group of settings in { }" }] };
  }
  reader.onlyKeys(body, ["version", "mechanic", "title", "intro", "video", "take", "scoring"], "");
  if (body.version !== undefined && body.version !== FORMAT_MAJOR) {
    reader.fail("version", `must be the number ${FORMAT_MAJOR}, the only major version of the lesson format so far`);
  }
  if (body.mechanic !== "feel-it") reader.fail("mechanic", 'must be "feel-it"');
  const spec: FeelItSpec = {
    mechanic: "feel-it",
    title: readTitle(reader, body.title),
    intro: readIntro(reader, body.intro),
    video: readVideo(reader, body),
    take: readTake(reader, body),
    scoring: readScoring(reader, body),
  };
  if (reader.errors.length > 0) return { ok: false, errors: reader.errors };
  // The caps above count characters. A link counts bytes, and letters outside
  // the basic Latin alphabet take two to four each, so the link is measured too.
  if (specToLink(spec).length > LIMITS.linkChars) {
    return {
      ok: false,
      errors: [
        {
          field: "intro",
          message:
            "and the title are too long to fit in a link. Accented letters, other scripts and emoji take more room",
        },
      ],
    };
  }
  return { ok: true, spec };
}

function sameJson(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** Drops every value that matches `defaults`, and the group if nothing is left. */
function withoutDefaults<Group extends object>(group: Group, defaults: Partial<Group>): Partial<Group> | undefined {
  const kept = Object.entries(group).filter(([key, value]) => value !== (defaults as Fields)[key]);
  return kept.length > 0 ? (Object.fromEntries(kept) as Partial<Group>) : undefined;
}

/** The settings as they go into a link: only what differs from the defaults. */
export function minimalSpec(spec: FeelItSpec): object {
  return {
    mechanic: spec.mechanic,
    title: spec.title,
    ...(sameJson(spec.intro, DEFAULTS.intro) ? {} : { intro: spec.intro }),
    video: withoutDefaults(spec.video, DEFAULTS.video),
    take: withoutDefaults(spec.take, DEFAULTS.take),
    scoring: withoutDefaults(spec.scoring, DEFAULTS.scoring),
  };
}

/** The assignment code of a lesson: every setting, and the format version. */
export function specCode(spec: FeelItSpec): string {
  return assignmentCode({ version: FORMAT_MAJOR, ...spec });
}

/** The click-track lead-in is long enough to find the beat, in whole bars. */
function clickBars(beatsPerBar: number): number {
  const rule = format.fixed.clickLeadIn;
  if (beatsPerBar >= rule.oneBarFromBeats) return 1;
  return Math.max(rule.minBars, Math.ceil(rule.minClicks / beatsPerBar));
}

/** The full lesson data the mechanic plays, from a teacher's settings. */
export function specToLesson(spec: FeelItSpec): FeelItLesson {
  const { fixed } = format;
  const labels = fixed.steadinessLabels;
  return {
    id: `custom/${specCode(spec)}`,
    mechanic: "feel-it",
    contentVersion: FORMAT_MAJOR,
    title: spec.title,
    intro: spec.intro,
    video: {
      id: spec.video.id,
      title: fixed.videoTitle,
      startSec: spec.video.startSec,
      // The student may tap from the first note.
      cueSec: spec.video.startSec,
      stopSec: spec.video.stopSec,
      fadeMs: fixed.fadeMs,
    },
    take: { ...spec.take, clickBars: clickBars(spec.take.beatsPerBar) },
    tap: { ...fixed.tap },
    ruin: { ...fixed.ruin },
    scores: {
      tempo: { passWithinPct: spec.scoring.passWithinPct, rightOnWithinPct: fixed.rightOnWithinPct },
      steadiness: {
        passKey: "steady",
        bands: [
          { key: "steady", label: labels.steady, underPct: spec.scoring.steadyUnderPct },
          { key: "wobbly", label: labels.wobbly, underPct: spec.scoring.wobblyUnderPct },
          { key: "inconsistent", label: labels.inconsistent },
        ],
      },
      drift: { heldWithinPct: fixed.driftHeldWithinPct },
    },
  };
}

/** The lesson as it sits in a link, after "l=". */
export function specToLink(spec: FeelItSpec): string {
  return encodeLesson(FORMAT_MAJOR, minimalSpec(spec));
}

export type LinkedSpec =
  | { ok: true; spec: FeelItSpec }
  /** "version": the link was made for a lesson format this site does not have. */
  | { ok: false; reason: "missing" | "malformed" | "version" }
  /** `body` is what the link held, so the builder can fill in what it can read. */
  | { ok: false; reason: "invalid"; errors: FieldError[]; body: unknown };

/**
 * Reads and checks the lesson in a link. `encoded` is the part after "l=".
 * Plain JSON is read only where `plainJson` allows it, which is the builder:
 * a lesson an agent wrote is checked by a teacher before students see it.
 */
export function specFromLink(encoded: string | null, options: { plainJson?: boolean } = {}): LinkedSpec {
  const decoded = decodeLesson(encoded, options);
  if (!decoded.ok) return decoded;
  if (decoded.major !== undefined && decoded.major !== FORMAT_MAJOR) return { ok: false, reason: "version" };
  return readVersioned(decoded.body, decoded.major !== undefined);
}

/** Reads settings whose version has been looked for already. Plain JSON may not have said. */
function readVersioned(body: unknown, versionKnown: boolean): LinkedSpec {
  const read = readSpec(body);
  // A version given wrongly, such as "1.0.0", is named by readSpec. Only one left out is named here.
  const leftOut = !versionKnown && (!isFields(body) || body.version === undefined);
  const versionMissing: FieldError[] = leftOut
    ? [{ field: "version", message: `is required, and must be the number ${FORMAT_MAJOR}`, missing: true }]
    : [];
  const errors = [...versionMissing, ...(read.ok ? [] : read.errors)];
  if (read.ok && errors.length === 0) return read;
  return { ok: false, reason: "invalid", errors, body };
}

/** Reads a lesson typed or pasted as JSON text. */
export function specFromJson(json: string): LinkedSpec {
  if (json.trim() === "") return { ok: false, reason: "missing" };
  return specFromLink(json, { plainJson: true });
}
