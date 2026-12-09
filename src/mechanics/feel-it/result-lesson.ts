/**
 * Finds the lesson a result was made with, and that lesson's assignment code.
 * A result from a teacher-made lesson carries the lesson's settings. A result
 * from a lesson built into the site names it by ID.
 *
 * The code is always worked out again from the settings, never read from the
 * result, so a result from a changed lesson shows a different code.
 */
import { findLesson, type FeelItLesson } from "../../foundation/lesson";
import { assignmentCode } from "../../foundation/lesson-link";
import type { ResultEnvelope } from "../../foundation/result-link";
import { FORMAT_MAJOR, readSpec, specCode, specToLesson, specToLink } from "./spec";
import type { FeelItDetail } from "./summary";

export interface ResultLesson {
  lesson: FeelItLesson;
  /** The assignment code of the lesson. */
  code: string;
  /** For a teacher-made lesson, the lesson as it sits in a link, after "l=". */
  link?: string;
}

/** The assignment code of a lesson built into the site: all of its data. */
export function builtInCode(lesson: FeelItLesson): string {
  return assignmentCode(lesson);
}

function teacherMade(result: ResultEnvelope<FeelItDetail>): ResultLesson | undefined {
  if (result.c !== FORMAT_MAJOR) return undefined;
  const read = readSpec(result.l);
  if (!read.ok) return undefined;
  return { lesson: specToLesson(read.spec), code: specCode(read.spec), link: specToLink(read.spec) };
}

/** Undefined when the result is incomplete or its lesson cannot be read. */
export function lessonOfResult(result: ResultEnvelope<FeelItDetail>): ResultLesson | undefined {
  if (!result.d.best || !result.d.first) return undefined;
  if (result.l !== undefined) return teacherMade(result);
  const lesson = findLesson(result.a);
  if (!lesson || lesson.mechanic !== "feel-it") return undefined;
  return { lesson, code: builtInCode(lesson) };
}

/**
 * The tempo and bar a result was scored against. A teacher-made result is
 * read by the settings its code is worked out from. A built-in one keeps what
 * the take recorded, which debug mode can change.
 */
export function targetOfResult(
  result: ResultEnvelope<FeelItDetail>,
  from: ResultLesson,
): { bpm: number; beatsPerBar: number } {
  if (from.link) return { bpm: from.lesson.take.targetBpm, beatsPerBar: from.lesson.take.beatsPerBar };
  return { bpm: result.d.bpm, beatsPerBar: result.d.bb };
}
