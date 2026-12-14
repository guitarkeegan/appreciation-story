import { describe, expect, it } from "vitest";
import { findResults } from "../../foundation/grading";
import { activityUrl, findLesson, type MapItLesson, type PlayItLesson } from "../../foundation/lesson";
import { encodeResult, resultUrl } from "../../foundation/result-link";
import { gradeResults, readAssignment } from "../grading";
import { choose, newProgress as newMapProgress, recordCheck, sectionsOf } from "../map-it/checking";
import { toEnvelope as mapEnvelope } from "../map-it/result";
import { cellsOf } from "../registry";
import { PLAY_COLUMNS, playSpreadsheet, type PlayRowScores } from "./grading";
import { encodePath, pitchCount, soundCount, type Path } from "./path";
import { newProgress, playCode, toEnvelope, type Progress } from "./result";

const SITE = "https://example.org/site/";
const lesson = findLesson("week-1/orchestra-night") as PlayItLesson;
const path: Path = {
  pitch: Array.from({ length: pitchCount(lesson.take) }, (_, index) => Math.round((index / 95) * 255) / 255),
  sound: Array.from({ length: soundCount(lesson.take) }, () => true),
};

/** A finished result. */
function playResult(name: string, code: string, over: Partial<Progress> = {}, debug = false) {
  const progress: Progress = {
    ...newProgress(code, 4242, lesson),
    takes: 3,
    instrument: { c: [0, 1, 0], n: "Foghorn" },
    free: encodePath(path),
    climb: encodePath(path),
    t: 1_800_000_000,
    ...over,
  };
  return toEnvelope(lesson, progress, debug, name)!;
}

const mine = readAssignment(`https://example.org${activityUrl(lesson.id)}`);

describe("grading playing results", () => {
  it("reads the address of the built-in lesson as its assignment", () => {
    expect(mine).toEqual({ kind: "code", code: playCode(lesson) });
  });

  it("gives one row per result with what the instructor grades on", () => {
    const pasted = [playResult("Bo", "AAAAAA", { takes: 7, climbShort: true }), playResult("Ada", "BBBBBB")]
      .map((result) => `Submitted: ${resultUrl(result, SITE)} on Monday`)
      .join("\n");
    const rows = gradeResults(findResults(pasted), mine);
    expect(rows.map((row) => row.flags)).toEqual([[], []]);
    const [ada, bo] = rows.map((row) => row.scores as PlayRowScores);
    expect(ada).toMatchObject({
      mechanic: "play-it",
      name: "Ada",
      title: "Orchestra night",
      complete: true,
      takes: 3,
      short: false,
      instrument: "Foghorn",
      madeAt: 1_800_000_000,
      attemptCode: "BBBBBB",
    });
    expect(bo).toMatchObject({ name: "Bo", takes: 7, short: true });
    expect(cellsOf(ada!)).toEqual(["Both takes", "3", "At the top", "Foghorn"]);
    expect(cellsOf(bo!)).toEqual(["Both takes", "7", "A little short of the top", "Foghorn"]);
  });

  it("says when a take is missing", () => {
    const whole = playResult("Cy", "CCCCCC");
    const half = { ...whole, d: { ...whole.d, p: whole.d.p.slice(0, 1) } };
    const [row] = gradeResults([encodeResult(half)], mine);
    expect(row!.scores).toMatchObject({ complete: false });
    expect(cellsOf(row!.scores!)).toEqual(["A take is missing", "3", "", "Foghorn"]);
  });

  it("flags test results, earlier versions and the same attempt handed in twice", () => {
    const test = encodeResult(playResult("Cy", "CCCCCC", {}, true));
    const older = encodeResult({ ...playResult("Di", "DDDDDD"), c: lesson.contentVersion - 1 });
    const twice = [encodeResult(playResult("Ed", "EEEEEE")), encodeResult(playResult("Flo", "EEEEEE"))];
    const rows = gradeResults([test, older, ...twice], mine);
    expect(rows.map((row) => [row.scores?.name, row.flags])).toEqual([
      ["Ed", ["duplicate"]],
      ["Flo", ["duplicate"]],
      ["Di", ["earlier-version"]],
      ["Cy", ["test"]],
    ]);
  });

  it("handles a mixed paste: a mapping result is read by its own mechanic and flagged as another assignment", () => {
    const map = findLesson("week-1/label-the-tape-box") as MapItLesson;
    const piece = map.pieces[0]!;
    const sections = sectionsOf(piece);
    const labelled = sections.reduce(
      (progress, section, index) => choose(progress, index, section.accept[0]!),
      newMapProgress("GGGGGG", sections.length),
    );
    const mapping = mapEnvelope(map, piece, recordCheck(labelled, sections, 1_800_000_000, 1), false, "Gus")!;
    const rows = gradeResults([encodeResult(mapping), encodeResult(playResult("Ada", "BBBBBB")), "1.broken.x"], mine);
    expect(rows.map((row) => [row.scores?.mechanic, row.flags])).toEqual([
      [undefined, ["edited"]],
      ["map-it", ["other-assignment"]],
      ["play-it", []],
    ]);
  });

  it("writes a spreadsheet with one cell for every column", () => {
    const rows = gradeResults([encodeResult(playResult("Ada", "BBBBBB", { climbShort: true })), "1.broken.x"], mine);
    const lines = playSpreadsheet(rows, (encoded) => `${SITE}result/#r=${encoded}`).split("\n");
    expect(lines[0]).toBe(PLAY_COLUMNS.join("\t"));
    expect(lines.every((line) => line.split("\t").length === PLAY_COLUMNS.length)).toBe(true);
    expect(lines[2]!.split("\t").slice(0, 5)).toEqual(["Ada", "Yes", "3", "A little short of the top", "Foghorn"]);
  });
});
