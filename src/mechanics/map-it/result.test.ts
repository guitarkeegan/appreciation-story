import { describe, expect, it } from "vitest";
import { findLesson, type MapItLesson } from "../../foundation/lesson";
import { decodeResult, encodeResult, MAX_ENCODED_LENGTH } from "../../foundation/result-link";
import { choose, newProgress, recordCheck, sectionsOf, type PieceProgress } from "./checking";
import { readMapResult, toEnvelope, verdictWords } from "./result";

const lesson = findLesson("week-1/label-the-tape-box") as MapItLesson;
const piece = lesson.pieces[0]!;
const sections = sectionsOf(piece);
const key = sections.map((section) => section.accept[0]!);

/** Labels every section, with the first `wrong` of them given a label the key does not accept. */
function checked(wrong: number, from: PieceProgress = newProgress("ABC234", sections.length)): PieceProgress {
  const labelled = key.reduce(
    (progress, right, index) => choose(progress, index, index < wrong ? (right === "solo" ? "verse" : "solo") : right),
    from,
  );
  return recordCheck(labelled, sections, 1_800_000_000, 1);
}

const LONG_NAME = "N".repeat(60);

describe("toEnvelope", () => {
  it("gives nothing before the first check, or without a name", () => {
    expect(toEnvelope(lesson, piece, newProgress("ABC234", sections.length), false, "Ada")).toBeUndefined();
    expect(toEnvelope(lesson, piece, checked(2), false, "")).toBeUndefined();
  });

  it("fits the longest name inside the limit for a link", () => {
    const envelope = toEnvelope(lesson, piece, checked(sections.length), true, LONG_NAME)!;
    expect(encodeResult(envelope).length).toBeLessThan(MAX_ENCODED_LENGTH);
  });
});

describe("readMapResult", () => {
  const through = (progress: PieceProgress, debug = false) => {
    const decoded = decodeResult(encodeResult(toEnvelope(lesson, piece, progress, debug, "Ada")!));
    if (!decoded.ok) throw new Error(decoded.reason);
    return readMapResult(decoded.result)!;
  };

  it("reads back an unfinished result as the student saw it", () => {
    const read = through(checked(2));
    expect(read.complete).toBe(false);
    expect(read.firstRight).toBe(sections.length - 2);
    expect(read.best).toBe(sections.length - 2);
    expect(read.last).toBe(sections.length - 2);
    expect(read.checks).toBe(1);
    expect(read.piece).toBe(piece.title);
    expect(read.first.map((line) => line.right)).toEqual(sections.map((_, index) => index >= 2));
    expect(read.first[0]).toEqual({ label: "Solo", right: false, startSec: 0 });
    expect(verdictWords(read)).toBe(`Not complete: ${sections.length - 2} of ${sections.length} right`);
    expect(read.test).toBe(false);
    expect(read.earlier).toBe(false);
  });

  it("keeps the first check when a later check completes the piece", () => {
    const read = through(checked(0, checked(3)));
    expect(read.complete).toBe(true);
    expect(read.firstRight).toBe(sections.length - 3);
    expect(read.best).toBe(sections.length);
    expect(read.checks).toBe(2);
    expect(verdictWords(read)).toBe("Complete: every section right");
  });

  it("reports the latest check of an unfinished result, not the best", () => {
    const worse = recordCheck(choose(choose(checked(1), 1, "solo"), 2, "solo"), sections, 1_800_000_100, 1);
    const read = through(worse);
    expect(read.best).toBe(sections.length - 1);
    expect(read.last).toBe(sections.length - 3);
    expect(verdictWords(read)).toBe(`Not complete: ${sections.length - 3} of ${sections.length} right`);
  });

  it("carries the version its first check was marked under", () => {
    const old = { ...checked(2), version: lesson.contentVersion - 1 };
    expect(through(old).earlier).toBe(true);
  });

  it("marks a result made in debug mode as a test", () => {
    expect(through(checked(0), true).test).toBe(true);
  });

  it("shows stored marks, not new ones, and says when the lesson has moved on", () => {
    const envelope = toEnvelope(lesson, piece, checked(0), false, "Ada")!;
    // A result whose marks disagree with today's key: the key was corrected after it was made.
    const older = { ...envelope, c: lesson.contentVersion - 1, d: { ...envelope.d, fm: "0".repeat(sections.length) } };
    const read = readMapResult(older)!;
    expect(read.earlier).toBe(true);
    expect(read.firstRight).toBe(0);
    expect(read.first.every((line) => !line.right)).toBe(true);
  });

  it("gives nothing for another mechanic's result or a damaged one", () => {
    const envelope = toEnvelope(lesson, piece, checked(0), false, "Ada")!;
    expect(readMapResult({ ...envelope, a: "week-1/find-the-tempo" })).toBeUndefined();
    expect(readMapResult({ ...envelope, d: { ...envelope.d, fm: "1" } })).toBeUndefined();
    expect(readMapResult({ ...envelope, d: {} })).toBeUndefined();
  });

  it("still reads a result for a piece the lesson no longer has", () => {
    const envelope = toEnvelope(lesson, piece, checked(1), false, "Ada")!;
    const read = readMapResult({ ...envelope, d: { ...envelope.d, p: "gone" } })!;
    expect(read.piece).toBe("gone");
    expect(read.first[0]!.startSec).toBeUndefined();
  });
});
