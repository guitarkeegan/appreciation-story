/**
 * Matching a mix: pure logic, with no screen, clock, sound or storage.
 *
 * The student moves faders until their mix matches a target. A check marks
 * each track right or not yet and never says which way to move. What is
 * compared is the balance: how loud each track is against the others. A mix
 * with every fader a little lower than the target is still a match.
 */
import type { CompareItLesson, MixLevels } from "../../foundation/lesson";

/** What the browser remembers about one round. */
export interface RoundProgress {
  /** The student's fader levels, in decibels, in fader order. */
  levels: number[];
  /** The mark each track got at the last check. Null where it has not been checked, or its fader has moved since. */
  marks: (boolean | null)[];
  checks: number;
  /** How many tracks were right at the latest check. */
  last?: number;
  /** How far off each track was at the first check, and the marks given, exactly as the student saw them. */
  first?: { errors: number[]; marks: boolean[] };
  complete: boolean;
}

/** What the browser remembers about a lesson, so a reload loses nothing. */
export interface MixProgress {
  /** Random attempt code, so a copied result is visible as a duplicate. */
  code: string;
  /** The round the student is on. */
  round: number;
  rounds: RoundProgress[];
  /** The lesson's content version when the first check was made. */
  version?: number;
  /** Seconds since 1970 of the latest check. */
  t?: number;
}

/** Levels in fader order, from levels listed by track ID. A track left out sits at 0 dB. */
export function inFaderOrder(lesson: CompareItLesson, levels: MixLevels): number[] {
  return lesson.tracks.map((track) => levels[track.id] ?? 0);
}

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
}

/** Which faders of a round the student cannot move, in fader order. */
export function lockedOf(lesson: CompareItLesson, round: number): boolean[] {
  const locked = lesson.rounds[round]?.locked ?? [];
  return lesson.tracks.map((track) => locked.includes(track.id));
}

/** Where the faders of a round start: a locked one on its target, and every other at the bottom, silent. */
function startOf(lesson: CompareItLesson, round: number, target: MixLevels): number[] {
  const locked = lockedOf(lesson, round);
  return inFaderOrder(lesson, target).map((level, track) => (locked[track] ? level : lesson.fader.minDb));
}

/** The levels as they sound: a fader at the very bottom lets nothing through. */
export function heardLevels(lesson: CompareItLesson, levels: readonly number[]): number[] {
  return levels.map((level) => (level <= lesson.fader.minDb ? -Infinity : level));
}

/**
 * How far each track is from the target, in decibels, measured against the
 * other tracks: above 0 is too loud. The middle distance is taken away from
 * every track, so turning the whole mix up or down changes nothing, and one
 * track that is far out does not make the others look wrong.
 *
 * Where some faders are locked, the middle is taken from those tracks alone.
 * They cannot move, so a track the student moved must never make one of them
 * look wrong. Otherwise it is taken from the tracks that sound: `floorDb` is
 * the bottom of a fader, where a track is silent and has no distance to speak of.
 */
export function errorsOf(
  levels: readonly number[],
  target: readonly number[],
  locked?: readonly boolean[],
  floorDb = -Infinity,
): number[] {
  const apart = levels.map((level, index) => level - (target[index] ?? 0));
  const held = apart.filter((_, index) => locked?.[index]);
  const sounding = apart.filter((_, index) => levels[index]! > floorDb);
  const measured = [held, sounding, apart].find((group) => group.length > 0) ?? apart;
  const middle = measured.length > 0 ? median(measured) : 0;
  return apart.map((distance) => distance - middle);
}

export function marksOf(errors: readonly number[], withinDb: number): boolean[] {
  return errors.map((error) => Math.abs(error) <= withinDb);
}

/**
 * How far off each track of a round is, and its mark. A silent track is never
 * right.
 *
 * A balance needs something to be measured against. With no locked track,
 * that is the tracks that sound, and they must be more than half of all the
 * tracks. One fader raised alone is its own measure and would be right at any
 * level, so until enough tracks sound none is marked right.
 */
export function judge(
  lesson: CompareItLesson,
  round: number,
  levels: readonly number[],
): { errors: number[]; marks: boolean[] } {
  const target = inFaderOrder(lesson, lesson.rounds[round]?.target ?? {});
  const locked = lockedOf(lesson, round);
  const errors = errorsOf(levels, target, locked, lesson.fader.minDb);
  const sounding = levels.filter((level) => level > lesson.fader.minDb).length;
  const measurable = locked.some(Boolean) || sounding * 2 > levels.length;
  const marks = marksOf(errors, lesson.matchWithinDb).map(
    (right, track) => measurable && right && levels[track]! > lesson.fader.minDb,
  );
  return { errors, marks };
}

export function newProgress(code: string, lesson: CompareItLesson): MixProgress {
  return {
    code,
    round: 0,
    rounds: lesson.rounds.map((round, index) => ({
      levels: startOf(lesson, index, round.target),
      marks: lesson.tracks.map(() => null),
      checks: 0,
      complete: false,
    })),
  };
}

/** Stored progress, if it still fits the lesson: the same number of rounds and of faders. */
export function fitsLesson(stored: MixProgress | undefined, lesson: CompareItLesson): stored is MixProgress {
  return (
    stored !== undefined &&
    Array.isArray(stored.rounds) &&
    stored.rounds.length === lesson.rounds.length &&
    typeof stored.round === "number" &&
    stored.round >= 0 &&
    stored.round < lesson.rounds.length &&
    stored.rounds.every(
      (round) =>
        Array.isArray(round.levels) &&
        round.levels.length === lesson.tracks.length &&
        Array.isArray(round.marks) &&
        round.marks.length === lesson.tracks.length,
    )
  );
}

function withRound(progress: MixProgress, change: (round: RoundProgress) => RoundProgress): MixProgress {
  return {
    ...progress,
    rounds: progress.rounds.map((round, index) => (index === progress.round ? change(round) : round)),
  };
}

/**
 * Moves one fader of the current round. Its mark is removed until the next
 * check. A matched round stays as it is, and so does a locked fader.
 */
export function setLevel(progress: MixProgress, lesson: CompareItLesson, track: number, db: number): MixProgress {
  const level = Math.min(lesson.fader.maxDb, Math.max(lesson.fader.minDb, db));
  const locked = lockedOf(lesson, progress.round)[track] === true;
  return withRound(progress, (round) =>
    locked || round.complete || round.levels[track] === level
      ? round
      : {
          ...round,
          levels: round.levels.map((old, index) => (index === track ? level : old)),
          marks: round.marks.map((mark, index) => (index === track ? null : mark)),
        },
  );
}

/** Checks the current round. `now` is in seconds since 1970. */
export function recordCheck(progress: MixProgress, lesson: CompareItLesson, now: number): MixProgress {
  const asked = lesson.rounds[progress.round];
  if (!asked) return progress;
  const started = progress.rounds.some((round) => round.checks > 0);
  const checked = withRound(progress, (round) => {
    if (round.complete) return round;
    const { errors, marks } = judge(lesson, progress.round, round.levels);
    return {
      ...round,
      marks,
      checks: round.checks + 1,
      last: marks.filter(Boolean).length,
      first: round.first ?? { errors, marks },
      complete: marks.every(Boolean),
    };
  });
  return { ...checked, t: now, version: started ? progress.version : lesson.contentVersion };
}

/** Moves on once the current round is matched. The last round has nowhere to move on to. */
export function nextRound(progress: MixProgress): MixProgress {
  const matched = progress.rounds[progress.round]?.complete === true;
  return matched && progress.round < progress.rounds.length - 1 ? { ...progress, round: progress.round + 1 } : progress;
}

export function roundsMatched(progress: Pick<MixProgress, "rounds">): number {
  return progress.rounds.filter((round) => round.complete).length;
}

export function totalChecks(progress: Pick<MixProgress, "rounds">): number {
  return progress.rounds.reduce((sum, round) => sum + round.checks, 0);
}
