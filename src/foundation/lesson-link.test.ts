import { describe, expect, it } from "vitest";
import {
  assignmentCode,
  createUrl,
  decodeLesson,
  encodeLesson,
  playUrl,
  readLessonParam,
  stableJson,
} from "./lesson-link";

describe("lesson link", () => {
  it("round-trips settings behind the major version", () => {
    const encoded = encodeLesson(1, { title: "Café", take: { targetBpm: 121 } });
    expect(encoded).toMatch(/^1\.[A-Za-z0-9_-]+$/);
    expect(decodeLesson(encoded)).toEqual({ ok: true, major: 1, body: { title: "Café", take: { targetBpm: 121 } } });
  });

  it("is read from the part of the address that is not sent to the server", () => {
    const encoded = encodeLesson(1, { title: "x" });
    for (const url of [
      playUrl(encoded, "https://example.org/site/"),
      createUrl(encoded, "https://example.org/site/"),
    ]) {
      const address = new URL(url);
      expect(address.search).toBe("");
      expect(readLessonParam(address)).toBe(encoded);
    }
    expect(new URL(playUrl(encoded, "https://example.org/site/")).pathname).toBe("/site/play/");
    expect(new URL(createUrl(encoded, "https://example.org/site/")).pathname).toBe("/site/create/");
  });

  it.each([null, "", "1", "1.", "x.eyJ9", "0.eyJ9", "1.eyJ9.extra", "1.%%%"])("refuses %j", (encoded) => {
    expect(decodeLesson(encoded).ok).toBe(false);
  });
});

describe("plain JSON in the builder's address", () => {
  const json = '{"version":1,"title":"1+1 C++ & 100% #1 (live)"}';
  const at = (hash: string) => readLessonParam({ hash }, { plainJson: true });

  it("is read when fully encoded, partly encoded, encoded twice or not at all", () => {
    expect(at(`#l=${encodeURIComponent(json)}`)).toBe(json);
    expect(at(`#l=${encodeURI(json)}`)).toBe(json);
    expect(at(`#l=${encodeURIComponent(encodeURIComponent(json))}`)).toBe(json);
    expect(at(`#l=${json}`)).toBe(json);
  });

  it("leaves out what a chat app put after the link", () => {
    expect(at(`#l=${encodeURIComponent(json)}.`)).toBe(json);
    expect(at(`#l=${encodeURIComponent(json)})`)).toBe(json);
  });

  it("is not looked for unless asked, and leaves a packed lesson alone", () => {
    expect(readLessonParam({ hash: "#l=%7B%22a%22%3A1%7D." })).toBe('{"a":1}.');
    expect(at("#l=1.eyJ9")).toBe("1.eyJ9");
    expect(at("")).toBeNull();
  });
});

describe("assignment code", () => {
  it("ignores the order settings are written in", () => {
    expect(stableJson({ b: 1, a: { d: [1, 2], c: null } })).toBe('{"a":{"c":null,"d":[1,2]},"b":1}');
    expect(assignmentCode({ a: 1, b: 2 })).toBe(assignmentCode({ b: 2, a: 1 }));
  });

  it("changes with any value", () => {
    expect(assignmentCode({ a: 1, b: 2 })).not.toBe(assignmentCode({ a: 1, b: 3 }));
    expect(assignmentCode({ a: [1, 2] })).not.toBe(assignmentCode({ a: [2, 1] }));
  });

  it("is two groups of four characters that are hard to misread", () => {
    expect(assignmentCode({ a: 1 })).toMatch(/^[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/);
  });
});
