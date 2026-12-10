/**
 * Checking a map: pure logic, with no screen, clock or storage.
 *
 * The student gives each section of a piece a label. A check marks each
 * section right or wrong and never says what the right label is. A piece is
 * complete when every section is right. The first check is kept as it was,
 * because it is the one score a student cannot improve by trying again.
 */
import type { MapItLesson, MapLabel, MapPiece, MapSection, SectionsLayer } from "../../foundation/lesson";

/** The label chosen for each section, by position. Null where none is chosen yet. */
export type Choices = (string | null)[];

export interface Check {
  /** Whether each section's label is one the key accepts. */
  marks: boolean[];
  right: number;
  total: number;
}

/** What the browser remembers about one piece, so a reload loses nothing. */
export interface PieceProgress {
  /** Random attempt code, so a copied result is visible as a duplicate. */
  code: string;
  choices: Choices;
  /**
   * The mark each section got at the last check. Null where the section has
   * not been checked, or its label has changed since.
   */
  marks: (boolean | null)[];
  checks: number;
  /** The labels and marks of the first check, exactly as the student saw them. */
  first?: { choices: string[]; marks: boolean[] };
  /** The lesson's content version when the first check was made. */
  version?: number;
  /** How many sections were right at the latest check. */
  last?: number;
  /** The most sections right at any one check. */
  best: number;
  complete: boolean;
  /** Seconds since 1970 of the latest check. */
  t?: number;
}

/** The layer the student labels. Week 1 keys have exactly one, of sections. */
export function sectionsOf(piece: MapPiece): MapSection[] {
  const layer: SectionsLayer | undefined = piece.layers.find((candidate) => candidate.kind === "sections");
  return layer?.items ?? [];
}

/** The labels offered for a piece: the lesson's, then the piece's own. */
export function labelsFor(lesson: MapItLesson, piece: MapPiece): MapLabel[] {
  return [...lesson.labels, ...piece.labels];
}

export function newProgress(code: string, sections: number): PieceProgress {
  return {
    code,
    choices: Array<string | null>(sections).fill(null),
    marks: Array<boolean | null>(sections).fill(null),
    checks: 0,
    best: 0,
    complete: false,
  };
}

/**
 * Stored progress, if it still fits the piece. Progress kept for a key with
 * a different number of sections cannot be shown against this one.
 */
export function fitsPiece(stored: PieceProgress | undefined, sections: number): stored is PieceProgress {
  return (
    stored !== undefined &&
    Array.isArray(stored.choices) &&
    Array.isArray(stored.marks) &&
    stored.choices.length === sections &&
    stored.marks.length === sections
  );
}

/** How many sections still have no label. A check waits until this is zero. */
export function unlabelled(choices: Choices): number {
  return choices.filter((choice) => choice === null).length;
}

export function checkSections(sections: readonly MapSection[], choices: Choices): Check {
  const marks = sections.map((section, index) => {
    const choice = choices[index];
    return choice != null && section.accept.includes(choice);
  });
  return { marks, right: marks.filter(Boolean).length, total: sections.length };
}

/** Changes one section's label. Its mark goes, because it described the old label. */
export function choose(progress: PieceProgress, index: number, labelId: string | null): PieceProgress {
  if (progress.complete || progress.choices[index] === labelId) return progress;
  const choices = progress.choices.map((choice, at) => (at === index ? labelId : choice));
  const marks = progress.marks.map((mark, at) => (at === index ? null : mark));
  return { ...progress, choices, marks };
}

/**
 * Records a check. Does nothing while a section is unlabelled, or once the
 * piece is complete. `version` is the lesson's content version: the first
 * check keeps it, so a result says which key its marks came from.
 */
export function recordCheck(
  progress: PieceProgress,
  sections: readonly MapSection[],
  nowSec: number,
  version: number,
): PieceProgress {
  if (progress.complete || unlabelled(progress.choices) > 0) return progress;
  const check = checkSections(sections, progress.choices);
  return {
    ...progress,
    marks: check.marks,
    checks: progress.checks + 1,
    first: progress.first ?? { choices: progress.choices as string[], marks: check.marks },
    version: progress.version ?? version,
    last: check.right,
    best: Math.max(progress.best, check.right),
    complete: check.right === check.total,
    t: nowSec,
  };
}

/** How many sections were right on the first check. Undefined before any check. */
export function firstRight(progress: Pick<PieceProgress, "first">): number | undefined {
  return progress.first?.marks.filter(Boolean).length;
}

/**
 * The section playing at a time, by position. Undefined in a gap, before
 * the first section or after the last.
 */
export function sectionAt(sections: readonly MapSection[], timeSec: number): number | undefined {
  const index = sections.findIndex((section) => timeSec >= section.startSec && timeSec < section.endSec);
  return index === -1 ? undefined : index;
}

/** Everything wrong with a lesson's answer keys, in words. Empty for a sound lesson. */
export function keyProblems(lesson: MapItLesson): string[] {
  const problems: string[] = [];
  if (lesson.pieces.length === 0) problems.push("The lesson has no pieces.");
  for (const piece of lesson.pieces) {
    const known = new Set(labelsFor(lesson, piece).map((label) => label.id));
    if (known.size !== labelsFor(lesson, piece).length) problems.push(`${piece.id}: two labels share an ID.`);
    const sections = sectionsOf(piece);
    if (sections.length === 0) problems.push(`${piece.id}: no sections to label.`);
    sections.forEach((section, index) => {
      const where = `${piece.id}, section ${index + 1}`;
      const previous = sections[index - 1];
      if (!(section.startSec >= 0 && section.endSec > section.startSec))
        problems.push(`${where}: ends before it starts.`);
      if (previous && section.startSec < previous.endSec)
        problems.push(`${where}: starts before section ${index} ends.`);
      if (section.accept.length === 0) problems.push(`${where}: accepts no label.`);
      for (const id of section.accept) {
        if (!known.has(id)) problems.push(`${where}: accepts "${id}", which is not a label.`);
      }
    });
  }
  return problems;
}
