import { describe, expect, it } from "vitest";
import builtIn from "../../lessons/week-1/find-the-tempo.json";
import type { FeelItLesson } from "../../foundation/lesson";
import { createUrl, playUrl } from "../../foundation/lesson-link";
import { encodeResult, resultUrl, type ResultEnvelope } from "../../foundation/result-link";
import { findResults, type Assignment } from "../../foundation/grading";
import { gradeResults, readAssignment } from "../grading";
import { COLUMNS, toSpreadsheet } from "./grading";
import { builtInCode } from "./result-lesson";
import { minimalSpec, readSpec, specCode, specToLesson, specToLink, type FeelItSpec } from "./spec";
import { toEnvelope, type FeelItDetail, type TakeSummary } from "./summary";

const SITE = "https://example.org/site/";

function read(input: unknown): FeelItSpec {
  const result = readSpec(input);
  if (!result.ok) throw new Error(JSON.stringify(result.errors));
  return result.spec;
}

const body = {
  mechanic: "feel-it",
  title: "Take Five",
  video: { id: "vmDDOFXSgAs", stopSec: 12 },
  take: { targetBpm: 172, beatsPerBar: 5 },
};
const lesson = read(body);
const edited = read({ ...body, scoring: { passWithinPct: 20 } });
const mine: Assignment = { kind: "code", code: specCode(lesson) };

const take = (passed: boolean): TakeSummary => ({
  b: passed ? 173.1 : 150,
  s: 3.2,
  d: 0.4,
  p: passed ? 1 : 0,
  sk: "steady",
  tb: passed ? "on" : "far",
  m: "song",
  bars: [173, 173, 173, 173],
});

interface Made {
  name: string;
  attempt: string;
  spec?: FeelItSpec;
  passed?: boolean;
  test?: boolean;
}

function result(made: Made): ResultEnvelope<FeelItDetail> {
  const spec = made.spec ?? lesson;
  const summary = take(made.passed ?? true);
  const progress = { code: made.attempt, takes: 3, t: 1796558400, first: summary, best: summary };
  return toEnvelope(specToLesson(spec), progress, made.test ?? false, made.name, minimalSpec(spec))!;
}

const encoded = (made: Made) => encodeResult(result(made));
const link = (made: Made) => resultUrl(result(made), SITE);

describe("finding results in pasted text", () => {
  it("pulls every results link out of messy text, in order", () => {
    const ada = link({ name: "Ada", attempt: "AAAAAA" });
    const grace = link({ name: "Grace", attempt: "BBBBBB" });
    const text = `Ada Lovelace  submitted Dec 9\n${ada}\n\nGrace: <a href="${grace}">my result</a>, thanks!\nNo link from Alan.`;
    expect(findResults(text)).toEqual([
      encoded({ name: "Ada", attempt: "AAAAAA" }),
      encoded({ name: "Grace", attempt: "BBBBBB" }),
    ]);
  });

  it("reads links made before results moved after the #, and escaped ones", () => {
    const one = encoded({ name: "Ada", attempt: "AAAAAA" });
    expect(findResults(`${SITE}result/?r=${one}`)).toEqual([one]);
    expect(findResults(`${SITE}result/%23r%3D${one}`)).toEqual([one]);
    expect(findResults(`${SITE}result/?x=1&amp;r=${one}`)).toEqual([one]);
  });

  it("finds a link that was cut short, and leaves out a full stop after a link", () => {
    const one = encoded({ name: "Ada", attempt: "AAAAAA" });
    expect(findResults(`Mine is ${SITE}result/#r=${one}.`)).toEqual([one]);
    const cut = one.slice(0, -30);
    expect(findResults(`${SITE}result/#r=${cut}`)).toEqual([cut]);
    expect(gradeResults([cut], mine)[0]?.flags).toEqual(["damaged"]);
  });

  it("lists a link once when it is straight after itself, as in pasted web-page source", () => {
    const ada = link({ name: "Ada", attempt: "AAAAAA" });
    const grace = link({ name: "Grace", attempt: "BBBBBB" });
    const html = `<a href="${ada}">${ada}</a> <a href="${grace}">${grace}</a>`;
    expect(findResults(html)).toHaveLength(2);
    expect(findResults(`${ada}\n${grace}\n${ada}`)).toHaveLength(3);
  });

  it("is not fooled by another site's address, or by marks around a link", () => {
    const one = encoded({ name: "Ada", attempt: "AAAAAA" });
    expect(findResults("https://canvas.example/speed_grader?assignment_id=3&r=12 and ?r=abc")).toEqual([]);
    expect(findResults(`_${SITE}result/#r=${one}_ (${SITE}result/#r=${one}-)`)).toEqual([one]);
  });

  it("finds nothing in text without results, or with a lesson link", () => {
    expect(findResults("")).toEqual([]);
    expect(findResults(`Here is the lesson: ${playUrl(specToLink(lesson), SITE)}`)).toEqual([]);
  });
});

describe("reading which assignment is being graded", () => {
  it("takes an assignment code, however it is typed", () => {
    const code = specCode(lesson);
    expect(readAssignment(code)).toEqual(mine);
    expect(readAssignment(`  ${code.toLowerCase().replace("-", " ")} `)).toEqual(mine);
    expect(readAssignment(code.replace("-", ""))).toEqual(mine);
  });

  it("works the code out from a student link or a setup link", () => {
    expect(readAssignment(playUrl(specToLink(lesson), SITE))).toEqual(mine);
    expect(readAssignment(createUrl(specToLink(lesson), SITE))).toEqual(mine);
  });

  it("works the code out for a lesson built into the site, from its address", () => {
    expect(readAssignment(`${SITE}week-1/find-the-tempo/`)).toEqual({
      kind: "code",
      code: builtInCode(builtIn as FeelItLesson),
    });
  });

  it("reads a code or link with marks or spaces around it", () => {
    const code = specCode(lesson);
    expect(readAssignment(`"${code}."`)).toEqual(mine);
    expect(readAssignment(code.replace("-", " - "))).toEqual(mine);
    expect(readAssignment(`<${playUrl(specToLink(lesson), SITE)}>.`)).toEqual(mine);
    expect(readAssignment(`(${createUrl(specToLink(lesson), SITE)})`)).toEqual(mine);
  });

  it("says when a results link was given in place of the lesson link", () => {
    expect(readAssignment(link({ name: "Ada", attempt: "AAAAAA" }))).toEqual({ kind: "result" });
  });

  it("tells nothing given from something it cannot read", () => {
    expect(readAssignment("  ")).toEqual({ kind: "none" });
    expect(readAssignment("my tempo lesson")).toEqual({ kind: "unreadable" });
    expect(readAssignment(`${SITE}play/#l=1.garbage`)).toEqual({ kind: "unreadable" });
  });
});

describe("grading results", () => {
  it("gives a row of scores for a good result, with no flags", () => {
    const [row] = gradeResults([encoded({ name: "Ada Lovelace", attempt: "AAAAAA" })], mine);
    expect(row).toMatchObject({
      flags: [],
      scores: {
        name: "Ada Lovelace",
        title: "Take Five",
        passed: true,
        bpm: 173.1,
        targetBpm: 172,
        steadinessPct: 3.2,
        steadinessLabel: "Steady",
        takes: 3,
        madeAt: 1796558400,
        assignmentCode: specCode(lesson),
        attemptCode: "AAAAAA",
      },
    });
  });

  it("flags a result from a lesson with a changed setting", () => {
    const [row] = gradeResults([encoded({ name: "Ada", attempt: "AAAAAA", spec: edited })], mine);
    expect(row?.flags).toEqual(["other-assignment"]);
    expect(row?.scores?.assignmentCode).toBe(specCode(edited));
  });

  it("flags the same attempt handed in twice, under one name or two", () => {
    const rows = gradeResults(
      [
        encoded({ name: "Ada", attempt: "AAAAAA" }),
        encoded({ name: "Grace", attempt: "AAAAAA" }),
        encoded({ name: "Alan", attempt: "CCCCCC" }),
        encoded({ name: "Alan", attempt: "CCCCCC" }),
        encoded({ name: "Mary", attempt: "DDDDDD" }),
      ],
      mine,
    );
    expect(rows.map((row) => [row.scores?.name, row.flags])).toEqual([
      ["Ada", ["duplicate"]],
      ["Alan", ["duplicate"]],
      ["Alan", ["duplicate"]],
      ["Grace", ["duplicate"]],
      ["Mary", []],
    ]);
  });

  it("flags a link edited by hand, a damaged link and a test result", () => {
    const good = encoded({ name: "Ada", attempt: "AAAAAA" });
    const [version, packed, sum] = good.split(".");
    const tampered = `${version}.${packed!.slice(0, -2)}AA.${sum}`;
    const rows = gradeResults(
      [encoded({ name: "Tess", attempt: "TTTTTT", test: true }), tampered, "1.x.y.z", "9.abc.def"],
      mine,
    );
    expect(rows.map((row) => row.flags)).toEqual([["damaged"], ["damaged"], ["edited"], ["test"]]);
    expect(rows[2]?.scores).toBeUndefined();
  });

  it("flags a result whose lesson cannot be read", () => {
    const unknown = encodeResult({ ...result({ name: "Ada", attempt: "AAAAAA" }), l: { mechanic: "feel-it" } });
    expect(gradeResults([unknown], mine).map((row) => row.flags)).toEqual([["unknown"]]);
  });

  it("puts flagged rows first, the most serious first, then rows in order of name", () => {
    const rows = gradeResults(
      [
        encoded({ name: "Zed", attempt: "ZZZZZZ" }),
        encoded({ name: "Bea", attempt: "BBBBBB", spec: edited, test: true }),
        encoded({ name: "Ada", attempt: "AAAAAA" }),
        encoded({ name: "Cal", attempt: "CCCCCC", test: true }),
      ],
      mine,
    );
    expect(rows.map((row) => [row.scores?.name, row.flags])).toEqual([
      ["Bea", ["other-assignment", "test"]],
      ["Cal", ["test"]],
      ["Ada", []],
      ["Zed", []],
    ]);
  });

  it("lists results without checking the code when no assignment is given", () => {
    const rows = gradeResults([encoded({ name: "Ada", attempt: "AAAAAA", spec: edited })], { kind: "none" });
    expect(rows[0]?.flags).toEqual([]);
  });

  it("checks all 40 of a class", () => {
    const text = Array.from(
      { length: 40 },
      (_unused, i) => `Student ${i}: ${link({ name: `Student ${i}`, attempt: `A${String(i).padStart(5, "0")}` })}`,
    ).join("\n");
    const rows = gradeResults(findResults(text), mine);
    expect(rows).toHaveLength(40);
    expect(rows.every((row) => row.flags.length === 0)).toBe(true);
  });
});

describe("the table for a spreadsheet", () => {
  const urlFor = (one: string) => `${SITE}result/#r=${one}`;

  it("has a heading row and one tab-separated row per result", () => {
    const rows = gradeResults([encoded({ name: "Ada", attempt: "AAAAAA", passed: false }), "1.x.y"], mine);
    const lines = toSpreadsheet(rows, urlFor).split("\n");
    expect(lines).toHaveLength(3);
    expect(lines[0]).toBe(COLUMNS.join("\t"));
    expect(lines.every((line) => line.split("\t").length === COLUMNS.length)).toBe(true);
    expect(lines[1]).toBe(`\t\t\t\t\t\t\t\t\t\tLink changed since it was made, or cut short\t${SITE}result/#r=1.x.y`);
    expect(lines[2]?.split("\t").slice(0, 11)).toEqual([
      "Ada",
      "No",
      "150",
      "172",
      "Steady",
      "3.2",
      "3",
      "2026-12-06 12:00",
      specCode(lesson),
      "AAAAAA",
      "",
    ]);
  });

  it("leaves the time blank when a made-up result holds one no calendar does", () => {
    const forged = encodeResult({ ...result({ name: "Ada", attempt: "AAAAAA" }), t: 1e20 });
    expect(
      toSpreadsheet(gradeResults([forged], mine), urlFor)
        .split("\n")[1]
        ?.split("\t")[7],
    ).toBe("");
  });

  it("keeps a name from breaking the table or running as a formula", () => {
    const rows = gradeResults([encoded({ name: "=SUM(A1)\tx", attempt: "AAAAAA" })], mine);
    expect(toSpreadsheet(rows, urlFor).split("\n")[1]?.split("\t")[0]).toBe("'=SUM(A1) x");
  });
});
