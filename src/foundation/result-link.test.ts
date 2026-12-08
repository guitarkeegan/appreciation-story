import { describe, expect, it } from "vitest";
import {
  cleanName,
  decodeResult,
  encodeResult,
  MAX_ENCODED_LENGTH,
  newAttemptCode,
  readResultParam,
  resultUrl,
  type ResultEnvelope,
} from "./result-link";

const result: ResultEnvelope = {
  a: "week-1/find-the-tempo",
  c: 1,
  t: 1796558400,
  k: "7KQ2MX",
  n: 3,
  d: { bpm: 130, best: { b: 128.4, s: 3.1, bars: [129.1, 128.8, 127.9, 127.6] } },
};

describe("results link", () => {
  it("round-trips a result", () => {
    expect(decodeResult(encodeResult(result))).toEqual({ ok: true, result });
  });

  it("uses only characters that are safe in a web address", () => {
    expect(encodeResult(result)).toMatch(/^[A-Za-z0-9._-]+$/);
  });

  it("survives being put in an address and read back", () => {
    const url = new URL(resultUrl(result, "https://example.org/site/"));
    expect(url.pathname).toBe("/site/result/");
    expect(decodeResult(readResultParam(url))).toEqual({ ok: true, result });
  });

  it("keeps the result out of the part of the address sent to the server", () => {
    const url = new URL(resultUrl({ ...result, w: "Ada Lovelace" }, "https://example.org/site/"));
    expect(url.search).toBe("");
    expect(url.hash).toMatch(/^#r=/);
  });

  it("still reads a link made before results moved after the #", () => {
    const old = new URL(`https://example.org/site/result/?r=${encodeResult(result)}`);
    expect(decodeResult(readResultParam(old))).toEqual({ ok: true, result });
  });

  it("carries the student's name, accents included", () => {
    const signed = { ...result, w: "Zoë Nguyễn-O'Brien" };
    expect(decodeResult(encodeResult(signed))).toEqual({ ok: true, result: signed });
  });

  it("rejects a link whose name was swapped for another", () => {
    const [format, , sum] = encodeResult({ ...result, w: "Ada Lovelace" }).split(".");
    const other = encodeResult({ ...result, w: "Someone Else" }).split(".")[1];
    expect(decodeResult(`${format}.${other}.${sum}`)).toEqual({ ok: false, reason: "checksum" });
  });

  it("rejects a name that is not text", () => {
    const odd = encodeResult({ ...result, w: 7 } as unknown as ResultEnvelope);
    expect(decodeResult(odd)).toEqual({ ok: false, reason: "malformed" });
  });

  it("tidies a typed name", () => {
    expect(cleanName("  Ada   Lovelace \n")).toBe("Ada Lovelace");
    expect(cleanName("   ")).toBe("");
    expect(cleanName("x".repeat(200))).toHaveLength(60);
  });

  it("keeps text outside the basic alphabet intact", () => {
    const accented = { ...result, d: { note: "tempo ♩ = 130, café" } };
    expect(decodeResult(encodeResult(accented))).toEqual({ ok: true, result: accented });
  });

  it("stays under the size limit for a 24-bar result", () => {
    const bars = Array.from({ length: 24 }, (_, i) => 80 + i / 10);
    const big = { ...result, w: "é".repeat(60), d: { bpm: 80, best: { bars }, first: { bars } } };
    expect(encodeResult(big).length).toBeLessThan(MAX_ENCODED_LENGTH);
  });

  it("rejects a result whose body was edited", () => {
    const [format, body, sum] = encodeResult(result).split(".");
    const better = encodeResult({ ...result, n: 1 }).split(".")[1];
    expect(decodeResult(`${format}.${better}.${sum}`)).toEqual({ ok: false, reason: "checksum" });
    expect(body).not.toBe(better);
  });

  it("rejects a missing, truncated or unknown-format result", () => {
    expect(decodeResult(null)).toEqual({ ok: false, reason: "missing" });
    expect(decodeResult("")).toEqual({ ok: false, reason: "missing" });
    expect(decodeResult("nonsense")).toEqual({ ok: false, reason: "malformed" });
    expect(decodeResult(encodeResult(result).replace(/^1\./, "9."))).toEqual({
      ok: false,
      reason: "malformed",
    });
    expect(decodeResult(encodeResult(result).slice(0, -3)).ok).toBe(false);
  });

  it("rejects a well-formed link that does not hold a result", () => {
    const notAResult = encodeResult({ hello: "world" } as unknown as ResultEnvelope);
    expect(decodeResult(notAResult)).toEqual({ ok: false, reason: "malformed" });
  });

  it("makes attempt codes that differ from one another", () => {
    const codes = new Set(Array.from({ length: 50 }, newAttemptCode));
    expect(codes.size).toBe(50);
    expect([...codes][0]).toMatch(/^[2-9A-HJ-NP-Z]{6}$/);
  });
});
