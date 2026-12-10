import { describe, expect, it } from "vitest";
import builtIn from "../../lessons/week-1/find-the-tempo.json";
import format from "../../formats/feel-it-v1.json";
import {
  LIMITS,
  minimalSpec,
  readSpec,
  specCode,
  specFromJson,
  specFromLink,
  specToLesson,
  specToLink,
  type FeelItSpec,
} from "./spec";

const body = {
  mechanic: "feel-it",
  title: "Take Five",
  video: { id: "vmDDOFXSgAs", stopSec: 12 },
  take: { targetBpm: 172, beatsPerBar: 5 },
};

function read(input: unknown): FeelItSpec {
  const result = readSpec(input);
  if (!result.ok) throw new Error(JSON.stringify(result.errors));
  return result.spec;
}

function fieldsFailing(input: unknown): string[] {
  const result = readSpec(input);
  return result.ok ? [] : result.errors.map((error) => error.field);
}

describe("reading a lesson's settings", () => {
  it("fills in the defaults", () => {
    expect(read(body)).toEqual({
      mechanic: "feel-it",
      title: "Take Five",
      intro: format.defaults.intro,
      video: { id: "vmDDOFXSgAs", startSec: 0, stopSec: 12 },
      take: { targetBpm: 172, beatsPerBar: 5, bars: 4 },
      scoring: { passWithinPct: 5, steadyUnderPct: 8, wobblyUnderPct: 12 },
    });
  });

  it("tidies the spaces in text", () => {
    const spec = read({ ...body, title: "  Take   Five ", intro: [" One. ", "", "Two."] });
    expect(spec.title).toBe("Take Five");
    expect(spec.intro).toEqual(["One.", "Two."]);
  });

  it("reads an intro with nothing in it as an intro left out", () => {
    expect(read({ ...body, intro: [] }).intro).toEqual(format.defaults.intro);
    expect(read({ ...body, intro: ["", "  "] }).intro).toEqual(format.defaults.intro);
  });

  it("names every setting that fails, not only the first", () => {
    expect(fieldsFailing({ mechanic: "map-it", video: { id: "short" }, take: { targetBpm: 300 }, colour: 1 })).toEqual([
      "colour",
      "mechanic",
      "title",
      "video.id",
      "video.stopSec",
      "take.targetBpm",
    ]);
  });

  it("refuses anything that is not a group of settings", () => {
    expect(fieldsFailing("lesson")).toEqual(["lesson"]);
    expect(fieldsFailing(null)).toEqual(["lesson"]);
    expect(fieldsFailing([body])).toEqual(["lesson"]);
  });

  it.each([
    ["a tempo under 40", { take: { targetBpm: 39 } }, "take.targetBpm"],
    ["a tempo over 220", { take: { targetBpm: 221 } }, "take.targetBpm"],
    ["one beat per bar", { take: { targetBpm: 100, beatsPerBar: 1 } }, "take.beatsPerBar"],
    ["17 beats per bar", { take: { targetBpm: 100, beatsPerBar: 17, bars: 2 } }, "take.beatsPerBar"],
    ["half a beat per bar", { take: { targetBpm: 100, beatsPerBar: 3.5 } }, "take.beatsPerBar"],
    ["one bar", { take: { targetBpm: 100, bars: 1 } }, "take.bars"],
    ["nine bars", { take: { targetBpm: 100, bars: 9 } }, "take.bars"],
    ["more than 48 taps", { take: { targetBpm: 100, beatsPerBar: 7, bars: 7 } }, "take.bars"],
    ["a clip under 4 seconds", { video: { id: "vmDDOFXSgAs", startSec: 10, stopSec: 13.9 } }, "video.stopSec"],
    ["a clip that starts before 0", { video: { id: "vmDDOFXSgAs", startSec: -1, stopSec: 9 } }, "video.startSec"],
    ["a tempo given as text", { take: { targetBpm: "120" } }, "take.targetBpm"],
    ["a title over the cap", { title: "x".repeat(LIMITS.titleChars + 1) }, "title"],
    ["an intro over the cap", { intro: ["x".repeat(LIMITS.introChars + 1)] }, "intro"],
    ["too many intro paragraphs", { intro: ["a", "b", "c", "d", "e"] }, "intro"],
    ["an intro that is not a list", { intro: "Listen." }, "intro"],
    ["a pass mark tighter than right on", { scoring: { passWithinPct: 1 } }, "scoring.passWithinPct"],
    [
      "a wobbly band under the steady one",
      { scoring: { steadyUnderPct: 10, wobblyUnderPct: 10 } },
      "scoring.wobblyUnderPct",
    ],
    ["a title with nothing to read", { title: " \u200b " }, "title"],
    ["a setting given as null", { take: { targetBpm: 100, bars: null } }, "take.bars"],
    ["text too long for a link once encoded", { intro: ["\u4e2d".repeat(LIMITS.introChars)] }, "intro"],
    ["a setting the format does not have", { take: { targetBpm: 100, swing: true } }, "take.swing"],
    ["another version", { version: 2 }, "version"],
  ])("refuses %s", (_name, change, field) => {
    expect(fieldsFailing({ ...body, ...change })).toEqual([field]);
  });

  it.each([
    ["the limits of the tempo", { take: { targetBpm: 40 } }],
    ["16 beats per bar and 48 taps", { take: { targetBpm: 220, beatsPerBar: 16, bars: 3 } }],
    ["a clip of exactly 4 seconds", { video: { id: "vmDDOFXSgAs", startSec: 30, stopSec: 34 } }],
    ["the version it is", { version: 1 }],
  ])("accepts %s", (_name, change) => {
    expect(fieldsFailing({ ...body, ...change })).toEqual([]);
  });
});

describe("a lesson in a link", () => {
  it("holds only what differs from the defaults", () => {
    expect(minimalSpec(read(body))).toEqual(body);
    expect(minimalSpec(read({ ...body, scoring: { passWithinPct: 8 } }))).toEqual({
      ...body,
      scoring: { passWithinPct: 8 },
    });
  });

  it("round-trips", () => {
    const spec = read({ ...body, intro: ["Écoutez l'introduction 🎷."], scoring: { steadyUnderPct: 6 } });
    expect(specFromLink(specToLink(spec))).toEqual({ ok: true, spec });
  });

  it("starts with the major version, readable in the address", () => {
    expect(specToLink(read(body))).toMatch(/^1\.[A-Za-z0-9_-]+$/);
  });

  it("refuses a link from a format it does not have", () => {
    expect(specFromLink(specToLink(read(body)).replace(/^1\./, "2."))).toEqual({ ok: false, reason: "version" });
  });

  it("reports a missing or damaged link", () => {
    expect(specFromLink(null)).toEqual({ ok: false, reason: "missing" });
    expect(specFromLink("1.not-json")).toEqual({ ok: false, reason: "malformed" });
    expect(specFromLink("eyJ9")).toEqual({ ok: false, reason: "malformed" });
  });

  it("reports settings that cannot be played", () => {
    const link = specToLink({ ...read(body), take: { targetBpm: 500, beatsPerBar: 5, bars: 4 } });
    expect(specFromLink(link)).toMatchObject({ ok: false, reason: "invalid", errors: [{ field: "take.targetBpm" }] });
  });

  it("fits the longest title and intro in plain letters, with every setting spelled out", () => {
    const spec = read({
      ...body,
      title: "t".repeat(LIMITS.titleChars),
      intro: Array.from({ length: LIMITS.introParagraphs }, () =>
        "x".repeat(LIMITS.introChars / LIMITS.introParagraphs),
      ),
      video: { id: "vmDDOFXSgAs", startSec: 13600.55, stopSec: 13720.55 },
      take: { targetBpm: 172.55, beatsPerBar: 6, bars: 8 },
      scoring: { passWithinPct: 7.55, steadyUnderPct: 9.55, wobblyUnderPct: 14.55 },
    });
    expect(specToLink(spec).length).toBeLessThanOrEqual(LIMITS.linkChars);
  });
});

describe("a lesson as plain JSON", () => {
  const json = JSON.stringify({ version: 1, ...body });

  it("is read where plain JSON is allowed, and gives the same lesson as the packed form", () => {
    expect(specFromLink(json, { plainJson: true })).toEqual({ ok: true, spec: read(body) });
    expect(specFromJson(`  ${json}\n`)).toEqual({ ok: true, spec: read(body) });
  });

  it("survives being percent-encoded into an address and read back", () => {
    const url = new URL(
      `https://example.org/site/create/#l=${encodeURIComponent(JSON.stringify({ version: 1, ...body, title: "Caf\u00e9 & more #1 + 100%" }))}`,
    );
    const encoded = new URLSearchParams(url.hash.slice(1)).get("l");
    expect(specFromLink(encoded, { plainJson: true })).toMatchObject({
      ok: true,
      spec: { title: "Caf\u00e9 & more #1 + 100%" },
    });
  });

  it("is not read by the student page, so a teacher checks it first", () => {
    expect(specFromLink(json)).toEqual({ ok: false, reason: "malformed" });
  });

  it("must say which version it is", () => {
    expect(specFromJson(JSON.stringify(body))).toMatchObject({
      ok: false,
      reason: "invalid",
      errors: [{ field: "version", missing: true }],
    });
    expect(specFromJson(JSON.stringify({ version: 2, ...body }))).toEqual({ ok: false, reason: "version" });
  });

  it("names a version given wrongly once, and does not call it missing", () => {
    for (const version of ["1", "1.0.0", 1.5, 0, null]) {
      const read = specFromJson(JSON.stringify({ ...body, version }));
      expect(read).toMatchObject({ ok: false, reason: "invalid" });
      const errors = read.ok || read.reason !== "invalid" ? [] : read.errors;
      expect(errors.map((error) => [error.field, error.missing])).toEqual([["version", undefined]]);
    }
  });

  it("names every setting that fails, and hands back what it was given", () => {
    const bad = { version: 1, ...body, take: { targetBpm: 900 }, colour: 1 };
    expect(specFromJson(JSON.stringify(bad))).toEqual({
      ok: false,
      reason: "invalid",
      errors: [
        { field: "colour", message: "is not a setting of this lesson format" },
        { field: "take.targetBpm", message: "must be between 40 and 220" },
      ],
      body: bad,
    });
  });

  it("tells text that is not JSON from nothing at all", () => {
    expect(specFromJson("{ not json")).toEqual({ ok: false, reason: "malformed" });
    expect(specFromJson("   ")).toEqual({ ok: false, reason: "missing" });
    expect(specFromJson("[1, 2]")).toEqual({ ok: false, reason: "malformed" });
  });
});

describe("the assignment code", () => {
  it("is the same for the same settings, however they were written", () => {
    const spelledOut = { ...body, video: { stopSec: 12, startSec: 0, id: "vmDDOFXSgAs" }, version: 1 };
    expect(specCode(read(spelledOut))).toBe(specCode(read(body)));
    expect(specCode(read(body))).toMatch(/^[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/);
  });

  it.each([
    ["the tempo", { take: { targetBpm: 172.5, beatsPerBar: 5 } }],
    ["the stop time", { video: { id: "vmDDOFXSgAs", stopSec: 12.5 } }],
    ["the title", { title: "Take five" }],
    ["the intro", { intro: ["Listen."] }],
    ["the pass mark", { scoring: { passWithinPct: 6 } }],
  ])("changes when %s changes", (_name, change) => {
    expect(specCode(read({ ...body, ...change }))).not.toBe(specCode(read(body)));
  });
});

describe("the lesson the mechanic plays", () => {
  it("is named by its assignment code, so each lesson keeps its own take count", () => {
    const spec = read(body);
    expect(specToLesson(spec).id).toBe(`custom/${specCode(spec)}`);
  });

  it("lets the student tap from the first note and stops at the stop time", () => {
    const lesson = specToLesson(read({ ...body, video: { id: "vmDDOFXSgAs", startSec: 20, stopSec: 31 } }));
    expect(lesson.video).toMatchObject({ startSec: 20, cueSec: 20, stopSec: 31 });
  });

  it.each([
    [2, 4],
    [3, 3],
    [4, 2],
    [7, 2],
    [8, 1],
    [16, 1],
  ])("gives %i beats per bar a click lead-in of %i bars", (beatsPerBar, clickBars) => {
    const lesson = specToLesson(read({ ...body, take: { targetBpm: 100, beatsPerBar, bars: 2 } }));
    expect(lesson.take.clickBars).toBe(clickBars);
  });

  // The defaults of a major version are frozen. If this fails because the
  // built-in lesson was retuned, the new values belong in a new major version.
  it("scores by the rules the built-in lesson had when version 1 was frozen", () => {
    const lesson = specToLesson(read(body));
    expect(lesson.scores).toEqual(builtIn.scores);
    expect(lesson.ruin).toEqual(builtIn.ruin);
    expect(lesson.tap).toEqual(builtIn.tap);
    expect(lesson.video.fadeMs).toBe(builtIn.video.fadeMs);
  });
});
