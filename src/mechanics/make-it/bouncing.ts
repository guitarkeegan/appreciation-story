/**
 * Bouncing down: pure logic, with no screen, clock, sound or storage.
 *
 * The student balances four tracks, mixes them onto one to free the other
 * three, adds new parts, and is then asked for a change the bounce has made
 * impossible. They go back once, or live with it, and answer two questions.
 */
import type { BounceLesson } from "../../foundation/lesson";

/** Where the student is. The order is fixed: "balance" comes round a second time for a student who goes back. */
export type BounceStep = "balance" | "overdub" | "request" | "choice" | "questions" | "done";

/** What the student did when the band asked for what the bounce had made impossible. */
export type BouncePath = "back" | "live";

/** What the browser remembers about a lesson, so a reload loses nothing. */
export interface BounceProgress {
  /** Random attempt code, so a copied result is visible as a duplicate. */
  code: string;
  step: BounceStep;
  /** The four faders, in decibels, in fader order. After a bounce they are what was bounced. */
  levels: number[];
  /** The one fader of the bounced mix. */
  trackOne: number;
  /** What is on each track the bounce freed: a place on the shelf, or nothing. */
  overdubs: (number | null)[];
  /** The level of each of those tracks. */
  overdubLevels: number[];
  /** How many times the tape has been bounced. */
  bounces: number;
  /** The track the band asks to have louder, fixed at the first bounce. */
  asked?: number;
  path?: BouncePath;
  /** Answers given to the multiple-choice question. */
  tries: number;
  /** Whether the first of them was right. */
  firstRight?: boolean;
  /** The option last answered, and whether the question is now answered rightly. */
  lastAnswer?: number;
  answered: boolean;
  written: string;
  /** The lesson's content version at the first bounce. */
  version?: number;
  /** Seconds since 1970 of the latest bounce or answer. */
  t?: number;
}

/** One free track for every track the tape has, bar the one the bounce lands on. */
export function freeTracks(lesson: Pick<BounceLesson, "tracks">): number {
  return lesson.tracks.length - 1;
}

function emptyTracks(lesson: BounceLesson): Pick<BounceProgress, "overdubs" | "overdubLevels" | "trackOne"> {
  const free = Array.from({ length: freeTracks(lesson) });
  return {
    trackOne: lesson.fader.startDb,
    overdubs: free.map(() => null),
    overdubLevels: free.map(() => lesson.fader.startDb),
  };
}

export function newProgress(code: string, lesson: BounceLesson): BounceProgress {
  return {
    code,
    step: "balance",
    levels: lesson.tracks.map(() => lesson.fader.startDb),
    ...emptyTracks(lesson),
    bounces: 0,
    tries: 0,
    answered: false,
    written: "",
  };
}

/** Stored progress, if it still fits the lesson: the same number of faders and of free tracks. */
export function fitsLesson(stored: BounceProgress | undefined, lesson: BounceLesson): stored is BounceProgress {
  return (
    stored !== undefined &&
    typeof stored.step === "string" &&
    Array.isArray(stored.levels) &&
    stored.levels.length === lesson.tracks.length &&
    Array.isArray(stored.overdubs) &&
    stored.overdubs.length === freeTracks(lesson) &&
    Array.isArray(stored.overdubLevels) &&
    stored.overdubLevels.length === freeTracks(lesson) &&
    (stored.asked === undefined || lesson.tracks[stored.asked] !== undefined) &&
    stored.overdubs.every((extra) => extra === null || lesson.extras[extra] !== undefined)
  );
}

const inTravel = (lesson: BounceLesson, db: number) => Math.min(lesson.fader.maxDb, Math.max(lesson.fader.minDb, db));

/** Moves one of the four faders. They exist only until the bounce. */
export function setFader(progress: BounceProgress, lesson: BounceLesson, track: number, db: number): BounceProgress {
  if (progress.step !== "balance" || progress.levels[track] === undefined) return progress;
  return { ...progress, levels: progress.levels.map((old, index) => (index === track ? inTravel(lesson, db) : old)) };
}

/** The track the band asks for under the lesson's rule: the one set lowest, the first of them in a tie. */
export function askedOf(lesson: Pick<BounceLesson, "request">, levels: readonly number[]): number {
  return levels.indexOf(Math.min(...levels));
}

/**
 * Mixes the four tracks onto track 1. The other tracks are empty again. What
 * the band will ask for is settled at the first bounce and does not change.
 */
export function bounce(progress: BounceProgress, lesson: BounceLesson, now: number): BounceProgress {
  if (progress.step !== "balance") return progress;
  return {
    ...progress,
    ...emptyTracks(lesson),
    step: "overdub",
    bounces: progress.bounces + 1,
    asked: progress.asked ?? askedOf(lesson, progress.levels),
    version: progress.version ?? lesson.contentVersion,
    t: now,
  };
}

/**
 * Moves the one fader of the bounced mix. Moving it when the band has asked
 * for one instrument is what shows the student that they cannot have it.
 */
export function setTrackOne(progress: BounceProgress, lesson: BounceLesson, db: number): BounceProgress {
  if (!["overdub", "request", "choice"].includes(progress.step)) return progress;
  const trackOne = inTravel(lesson, db);
  if (trackOne === progress.trackOne) return progress;
  return { ...progress, trackOne, step: progress.step === "request" ? "choice" : progress.step };
}

/** Puts a part from the shelf on a free track, or takes the track's part off. A part is on one track at a time. */
export function setOverdub(
  progress: BounceProgress,
  lesson: BounceLesson,
  slot: number,
  extra: number | null,
): BounceProgress {
  if (progress.step !== "overdub" || progress.overdubs[slot] === undefined) return progress;
  if (extra !== null && lesson.extras[extra] === undefined) return progress;
  return {
    ...progress,
    overdubs: progress.overdubs.map((old, index) => {
      if (index === slot) return extra;
      return old === extra ? null : old;
    }),
  };
}

export function setOverdubLevel(
  progress: BounceProgress,
  lesson: BounceLesson,
  slot: number,
  db: number,
): BounceProgress {
  if (progress.step !== "overdub" || progress.overdubLevels[slot] === undefined) return progress;
  return {
    ...progress,
    overdubLevels: progress.overdubLevels.map((old, index) => (index === slot ? inTravel(lesson, db) : old)),
  };
}

export function overdubCount(progress: Pick<BounceProgress, "overdubs">): number {
  return progress.overdubs.filter((extra) => extra !== null).length;
}

/**
 * Plays the mix to the band, once it has enough new parts. The first time,
 * the band asks for a change. The second time, the band accepts it.
 */
export function present(progress: BounceProgress, lesson: BounceLesson): BounceProgress {
  if (progress.step !== "overdub" || overdubCount(progress) < lesson.minOverdubs) return progress;
  return { ...progress, step: progress.path === "back" ? "questions" : "request" };
}

/** Back to the four tracks, once. The new parts are wiped and the balance is set again. */
export function goBack(progress: BounceProgress, lesson: BounceLesson): BounceProgress {
  if (progress.step !== "choice") return progress;
  return { ...progress, ...emptyTracks(lesson), step: "balance", path: "back" };
}

export function liveWithIt(progress: BounceProgress): BounceProgress {
  return progress.step === "choice" ? { ...progress, step: "questions", path: "live" } : progress;
}

/** Answers the multiple-choice question. A wrong answer can be tried again, and the first answer is remembered. */
export function answer(progress: BounceProgress, lesson: BounceLesson, option: number, now: number): BounceProgress {
  if (progress.step !== "questions" || progress.answered || lesson.question.options[option] === undefined) {
    return progress;
  }
  const right = option === lesson.question.correct;
  return {
    ...progress,
    tries: progress.tries + 1,
    firstRight: progress.firstRight ?? right,
    lastAnswer: option,
    answered: right,
    t: now,
  };
}

/** A written answer as it is kept: runs of white space made one space, and no longer than the lesson allows. */
export function cleanWritten(lesson: Pick<BounceLesson, "written">, typed: string): string {
  return typed.replace(/\s+/g, " ").trim().slice(0, lesson.written.maxChars).trim();
}

/** Keeps what the student has typed so far, as typed, up to the limit. */
export function write(progress: BounceProgress, lesson: BounceLesson, typed: string): BounceProgress {
  if (progress.step !== "questions") return progress;
  return { ...progress, written: typed.slice(0, lesson.written.maxChars) };
}

/** Whether both questions are answered: the first rightly, the second with any words at all. */
export function canFinish(progress: BounceProgress, lesson: BounceLesson): boolean {
  return progress.step === "questions" && progress.answered && cleanWritten(lesson, progress.written).length > 0;
}

export function finish(progress: BounceProgress, lesson: BounceLesson, now: number): BounceProgress {
  if (!canFinish(progress, lesson)) return progress;
  return { ...progress, step: "done", written: cleanWritten(lesson, progress.written), t: now };
}

/** What the tape machine plays: the four faders, whether they are bounced onto one, and the new parts. */
export interface BounceMix {
  /** The four tracks, in decibels. A fader at the very bottom is silent. */
  levels: number[];
  bounced: boolean;
  trackOne: number;
  /** The level of each part on the shelf, in the lesson's order. A part that is on no track is silent. */
  extras: number[];
}

/** A fader's level as it sounds: at the very bottom nothing comes through. */
function heard(lesson: Pick<BounceLesson, "fader">, db: number): number {
  return db <= lesson.fader.minDb ? -Infinity : db;
}

export function mixOf(
  lesson: Pick<BounceLesson, "fader" | "extras">,
  mix: Pick<BounceProgress, "levels" | "trackOne" | "overdubs" | "overdubLevels"> & { bounced: boolean },
): BounceMix {
  return {
    levels: mix.levels.map((db) => heard(lesson, db)),
    bounced: mix.bounced,
    trackOne: heard(lesson, mix.trackOne),
    extras: lesson.extras.map((_, extra) => {
      const slot = mix.bounced ? mix.overdubs.indexOf(extra) : -1;
      return slot < 0 ? -Infinity : heard(lesson, mix.overdubLevels[slot] ?? -Infinity);
    }),
  };
}

/** A line of the story with the asked-for instrument's name in it. */
export function withTrack(line: string, lesson: Pick<BounceLesson, "tracks">, asked: number | undefined): string {
  const name = lesson.tracks[asked ?? -1]?.name ?? "";
  return line.replaceAll("{track}", name.toLowerCase());
}
