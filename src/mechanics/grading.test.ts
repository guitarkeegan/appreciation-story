import { describe, expect, it } from "vitest";
import feelItLesson from "../lessons/week-1/find-the-tempo.json";
import { findResults } from "../foundation/grading";
import { activityUrl, findLesson, type FeelItLesson, type MapItLesson } from "../foundation/lesson";
import { encodeResult, resultUrl } from "../foundation/result-link";
import { toEnvelope as feelItEnvelope } from "./feel-it/summary";
import { gradeResults, readAssignment } from "./grading";
import { choose, newProgress, recordCheck, sectionsOf } from "./map-it/checking";
import { MAP_COLUMNS, mapSpreadsheet, type MapRowScores } from "./map-it/grading";
import { mapCode, toEnvelope } from "./map-it/result";

const SITE = "https://example.org/site/";
const lesson = findLesson("week-1/label-the-tape-box") as MapItLesson;
const piece = lesson.pieces[0]!;
const sections = sectionsOf(piece);

/** A result with the first `wrong` sections mislabelled on its one check. */
function mapResult(name: string, wrong: number, code: string, debug = false) {
  const labelled = sections.reduce(
    (progress, section, index) => choose(progress, index, index < wrong ? "solo" : section.accept[0]!),
    newProgress(code, sections.length),
  );
  return toEnvelope(lesson, piece, recordCheck(labelled, sections, 1_800_000_000, 1), debug, name)!;
}

const mine = readAssignment(`https://example.org${activityUrl(lesson.id)}`);

describe("grading map results", () => {
  it("reads the address of a built-in map as its assignment", () => {
    expect(mine).toEqual({ kind: "code", code: mapCode(lesson) });
  });

  it("gives one row per result with what the instructor grades on", () => {
    const pasted = [mapResult("Bo", 3, "AAAAAA"), mapResult("Ada", 0, "BBBBBB")]
      .map((result) => resultUrl(result, SITE))
      .join("\n");
    const rows = gradeResults(findResults(pasted), mine);
    expect(rows.map((row) => row.flags)).toEqual([[], []]);
    const [ada, bo] = rows.map((row) => row.scores as MapRowScores);
    expect(ada).toMatchObject({
      mechanic: "map-it",
      name: "Ada",
      complete: true,
      firstRight: sections.length,
      checks: 1,
    });
    expect(bo).toMatchObject({ name: "Bo", complete: false, firstRight: sections.length - 3, piece: piece.title });
  });

  it("flags test results, earlier versions and the same attempt handed in twice", () => {
    const test = encodeResult(mapResult("Cy", 0, "CCCCCC", true));
    const older = encodeResult({ ...mapResult("Di", 0, "DDDDDD"), c: lesson.contentVersion - 1 });
    const twice = [encodeResult(mapResult("Ed", 1, "EEEEEE")), encodeResult(mapResult("Flo", 1, "EEEEEE"))];
    const rows = gradeResults([test, older, ...twice], mine);
    expect(rows.map((row) => [row.scores?.name, row.flags])).toEqual([
      ["Ed", ["duplicate"]],
      ["Flo", ["duplicate"]],
      ["Di", ["earlier-version"]],
      ["Cy", ["test"]],
    ]);
  });

  it("flags a tapping result handed in to a mapping assignment", () => {
    const take = { b: 121, s: 3, d: 0, p: 1 as const, sk: "steady", tb: "on" as const, m: "song" as const };
    const tapping = feelItEnvelope(
      feelItLesson as FeelItLesson,
      { code: "GGGGGG", takes: 1, t: 1_800_000_000, first: take, best: take },
      false,
      "Gus",
    )!;
    const rows = gradeResults([encodeResult(tapping), encodeResult(mapResult("Ada", 0, "BBBBBB"))], mine);
    expect(rows.map((row) => [row.scores?.mechanic, row.flags])).toEqual([
      ["feel-it", ["other-assignment"]],
      ["map-it", []],
    ]);
  });

  it("writes a spreadsheet with one cell for every column", () => {
    const rows = gradeResults([encodeResult(mapResult("Ada", 2, "BBBBBB")), "1.broken.x"], mine);
    const lines = mapSpreadsheet(rows, (encoded) => `${SITE}result/#r=${encoded}`).split("\n");
    expect(lines[0]).toBe(MAP_COLUMNS.join("\t"));
    expect(lines.every((line) => line.split("\t").length === MAP_COLUMNS.length)).toBe(true);
    expect(lines[2]!.split("\t").slice(0, 7)).toEqual([
      "Ada",
      "No",
      `${sections.length - 2}`,
      `${sections.length - 2}`,
      `${sections.length}`,
      "1",
      piece.title,
    ]);
  });
});
