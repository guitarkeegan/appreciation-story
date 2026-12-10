import { describe, expect, it } from "vitest";
import builtIn from "../../lessons/week-1/find-the-tempo.json";
import type { FeelItLesson } from "../../foundation/lesson";
import { encodeResult, MAX_ENCODED_LENGTH, MAX_NAME_LENGTH, type ResultEnvelope } from "../../foundation/result-link";
import { builtInCode, lessonOfResult } from "./result-lesson";
import { LIMITS, minimalSpec, readSpec, specCode, specToLesson, specToLink, type FeelItSpec } from "./spec";
import { toEnvelope, type FeelItDetail, type Progress, type TakeSummary } from "./summary";
import { clipWords, clockWords, readClock } from "./words";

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

const take = (bars: number): TakeSummary => ({
  b: 172.4,
  s: 12.3,
  d: -10.2,
  p: 1,
  sk: "inconsistent",
  tb: "near",
  m: "click",
  bars: Array.from({ length: bars }, () => 172.4),
});

function resultFrom(spec: FeelItSpec, name = "Ada Lovelace"): ResultEnvelope<FeelItDetail> {
  const progress: Progress = {
    code: "7KQ2MX",
    takes: 3,
    t: 1796558400,
    first: take(spec.take.bars),
    best: take(spec.take.bars),
  };
  return toEnvelope(specToLesson(spec), progress, false, name, minimalSpec(spec))!;
}

describe("the lesson of a result", () => {
  it("is rebuilt from the settings a teacher-made result carries", () => {
    const spec = read(body);
    const from = lessonOfResult(resultFrom(spec));
    expect(from?.lesson).toEqual(specToLesson(spec));
    expect(from?.code).toBe(specCode(spec));
    expect(from?.link).toBeDefined();
  });

  it("gives two results from the same lesson the same code", () => {
    const spec = read(body);
    expect(lessonOfResult(resultFrom(spec, "Ada"))?.code).toBe(lessonOfResult(resultFrom(spec, "Grace"))?.code);
  });

  it("gives a result from an edited lesson a different code", () => {
    const edited = read({ ...body, take: { targetBpm: 150, beatsPerBar: 5 } });
    expect(lessonOfResult(resultFrom(edited))?.code).not.toBe(specCode(read(body)));
  });

  it("works the code out from the settings, not from what the result claims", () => {
    const edited = resultFrom(read({ ...body, scoring: { passWithinPct: 20 } }));
    const claiming = { ...edited, a: `custom/${specCode(read(body))}` };
    expect(lessonOfResult(claiming)?.code).toBe(specCode(read({ ...body, scoring: { passWithinPct: 20 } })));
  });

  it("refuses settings that fail the checks, or a format it does not have", () => {
    const result = resultFrom(read(body));
    expect(lessonOfResult({ ...result, l: { ...body, take: { targetBpm: 900 } } })).toBeUndefined();
    expect(lessonOfResult({ ...result, c: 2 })).toBeUndefined();
  });

  it("finds a built-in lesson by its ID and gives it a code the same way", () => {
    const lesson = builtIn as FeelItLesson;
    const progress: Progress = { code: "7KQ2MX", takes: 1, t: 1796558400, first: take(4), best: take(4) };
    const result = toEnvelope(lesson, progress, false, "Ada")!;
    expect(result.l).toBeUndefined();
    expect(lessonOfResult(result)).toEqual({ lesson, code: builtInCode(lesson) });
    expect(builtInCode({ ...lesson, take: { ...lesson.take, targetBpm: 122 } })).not.toBe(builtInCode(lesson));
  });

  it("does not know a result for an activity the site does not have", () => {
    const result = resultFrom(read(body));
    const { l: _settings, ...withoutLesson } = result;
    expect(lessonOfResult(withoutLesson)).toBeUndefined();
  });

  it("keeps the longest result under the limit for a results link", () => {
    // A lesson that fills the link, the most bars, and a long name in a
    // script that takes three bytes a letter.
    const filler = { ...body, take: { targetBpm: 172.55, beatsPerBar: 6, bars: 8 } };
    let longest = read(filler);
    for (let chars = LIMITS.introChars; chars > 0; chars--) {
      const attempt = readSpec({ ...filler, intro: ["\u00e9".repeat(chars)] });
      if (attempt.ok) {
        longest = attempt.spec;
        break;
      }
    }
    expect(specToLink(longest).length).toBeGreaterThan(LIMITS.linkChars - 4);
    const encoded = encodeResult(resultFrom(longest, "中".repeat(MAX_NAME_LENGTH)));
    expect(encoded.length).toBeLessThanOrEqual(MAX_ENCODED_LENGTH);
  });
});

describe("clip times in words", () => {
  it.each([
    [0, "0:00"],
    [6, "0:06"],
    [6.5, "0:06.5"],
    [65, "1:05"],
    [59.96, "1:00"],
    [3725.25, "62:05.3"],
  ])("writes %f seconds as %s", (seconds, words) => {
    expect(clockWords(seconds)).toBe(words);
  });

  it.each([0, 6, 6.5, 65, 59.9, 3725.3])("reads back %f seconds from its own words", (seconds) => {
    expect(readClock(clockWords(seconds))).toBeCloseTo(seconds);
  });

  it("names the start and the stop", () => {
    expect(clipWords({ startSec: 20, stopSec: 31.5 })).toBe("0:20 to 0:31.5");
  });
});
