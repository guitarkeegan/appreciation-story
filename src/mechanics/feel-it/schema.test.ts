import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { readLessonParam } from "../../foundation/lesson-link";
import format from "../../formats/feel-it-v1.json";
import {
  AGENT_INSTRUCTIONS_PATH,
  crossRules,
  lessonJsonSchema,
  PUBLISHED_SITE,
  SCHEMA_PATH,
} from "./schema";
import { LIMITS, readSpec, specFromLink } from "./spec";

const published = (path: string) => resolve(import.meta.dirname, "../../../public", path);
const schemaFile = published(SCHEMA_PATH);

// `pnpm schema` writes the published file again after the format gains a version.
if (process.env.WRITE_SCHEMA) writeFileSync(schemaFile, `${JSON.stringify(lessonJsonSchema(), null, 2)}\n`);

interface Property {
  minimum?: number;
  maximum?: number;
  default?: unknown;
  properties?: Record<string, Property>;
  required?: string[];
}
const schema = lessonJsonSchema() as Property & { $id: string; title: string };

describe("the published lesson schema", () => {
  it("is the schema built from the format, so it agrees with the checks", () => {
    expect(JSON.parse(readFileSync(schemaFile, "utf8"))).toEqual(lessonJsonSchema());
  });

  it("sits at its fixed address and carries the full format version", () => {
    expect(schema.$id).toBe("https://guitarkeegan.github.io/appreciation-story/schema/feel-it-v1.json");
    expect(schema.title).toContain(format.version);
  });

  it("names exactly the settings the checks accept", () => {
    const names = (group: Property | undefined) => Object.keys(group?.properties ?? {});
    const everything = {
      version: 1,
      mechanic: "feel-it",
      title: "x",
      intro: [],
      video: { id: "vmDDOFXSgAs", startSec: 0, stopSec: 9 },
      take: { targetBpm: 100, beatsPerBar: 4, bars: 4 },
      scoring: { passWithinPct: 5, steadyUnderPct: 8, wobblyUnderPct: 12 },
    };
    expect(readSpec(everything).ok).toBe(true);
    expect(names(schema).sort()).toEqual(Object.keys(everything).sort());
    for (const group of ["video", "take", "scoring"] as const) {
      expect(names(schema.properties?.[group]).sort()).toEqual(Object.keys(everything[group]).sort());
    }
  });

  it("requires what the checks require, and no more", () => {
    const minimal = { version: 1, mechanic: "feel-it", title: "x", video: { id: "vmDDOFXSgAs", stopSec: 9 }, take: { targetBpm: 100 } };
    expect(readSpec(minimal).ok).toBe(true);
    expect(schema.required?.sort()).toEqual(Object.keys(minimal).sort());
    expect(schema.properties?.video?.required).toEqual(["id", "stopSec"]);
    expect(schema.properties?.take?.required).toEqual(["targetBpm"]);
    expect(schema.properties?.scoring?.required).toBeUndefined();
  });

  it.each([
    ["take", "targetBpm", LIMITS.targetBpm],
    ["take", "beatsPerBar", LIMITS.beatsPerBar],
    ["take", "bars", LIMITS.bars],
    ["scoring", "passWithinPct", LIMITS.passWithinPct],
    ["scoring", "steadyUnderPct", LIMITS.steadyUnderPct],
  ] as const)("gives %s.%s the range the checks enforce", (group, name, limit) => {
    const property = schema.properties?.[group]?.properties?.[name];
    expect([property?.minimum, property?.maximum]).toEqual([limit.min, limit.max]);
    const base = { version: 1, mechanic: "feel-it", title: "x", video: { id: "vmDDOFXSgAs", stopSec: 9 }, take: { targetBpm: 100, bars: 2, beatsPerBar: 2 } };
    // The widest Wobbly limit keeps the rule between the two steadiness limits out of the way.
    const others = group === "take" ? base.take : { wobblyUnderPct: LIMITS.wobblyUnderPct.max };
    const set = (value: number) => readSpec({ ...base, [group]: { ...others, [name]: value } });
    expect(set(limit.min).ok).toBe(true);
    expect(set(limit.max).ok).toBe(true);
    expect(set(limit.min - 1).ok).toBe(false);
    expect(set(limit.max + 1).ok).toBe(false);
  });
});

describe("the instructions for agents", () => {
  const text = readFileSync(published(AGENT_INSTRUCTIONS_PATH), "utf8");

  it("give the addresses of the schema and the builder, and the format version", () => {
    expect(text).toContain(PUBLISHED_SITE + SCHEMA_PATH);
    expect(text).toContain(`${PUBLISHED_SITE}create/#l=`);
    expect(text).toContain(`version ${format.version}`);
  });

  it("state every rule the schema cannot express, and the main limits", () => {
    for (const rule of crossRules()) expect(text).toContain(rule);
    expect(text).toContain(`${LIMITS.targetBpm.min} to ${LIMITS.targetBpm.max}`);
    expect(text).toContain(`${LIMITS.beatsPerBar.min} to ${LIMITS.beatsPerBar.max}`);
    expect(text).toContain(`${LIMITS.bars.min} to ${LIMITS.bars.max}`);
    expect(text).toContain(`${LIMITS.titleChars} characters`);
  });

  it("have a worked example whose JSON passes the checks", () => {
    const json = /```json\n([\s\S]*?)```/.exec(text)?.[1];
    expect(readSpec(JSON.parse(json ?? "null")).ok).toBe(true);
  });

  it("have an example link that opens the builder with the example lesson", () => {
    const json = /```json\n([\s\S]*?)```/.exec(text)?.[1] ?? "null";
    const link = new RegExp(`${PUBLISHED_SITE}create/#l=%7B\\S+`).exec(text)?.[0];
    expect(link).toBeDefined();
    const fromLink = specFromLink(readLessonParam(new URL(link!)), { plainJson: true });
    expect(fromLink).toEqual(readSpec(JSON.parse(json)));
  });
});
