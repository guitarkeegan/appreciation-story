/**
 * Results link: the whole result travels inside a web address. Nothing is
 * stored anywhere else. The result sits after the "#", the one part of an
 * address a browser never sends to the server, because it carries the
 * student's name.
 *
 * The checksum only discourages casual editing. Anyone who reads this file can
 * forge a result, so results must never be described as secure.
 */
import { fromBase64Url, toBase64Url } from "./base64url";

export interface ResultEnvelope<Detail = unknown> {
  /** Activity ID, e.g. "week-1/find-the-tempo". */
  a: string;
  /** Content version of the lesson data the result was made with. */
  c: number;
  /** When the result was made, in seconds since 1970 (UTC). */
  t: number;
  /** Random attempt code, so a copied link is visible as a duplicate. */
  k: string;
  /** Number of takes started, including ruined ones. */
  n: number;
  /** The name the student typed. It is not checked against anything. */
  w?: string;
  /**
   * The settings of a teacher-made lesson, as they sit in its lesson link.
   * Absent for a lesson built into the site, which is found by its ID.
   */
  l?: object;
  /** Scores and anything else the activity needs to redraw its result. */
  d: Detail;
}

export type DecodeFailure = "missing" | "malformed" | "checksum";

export type Decoded<Detail> =
  | { ok: true; result: ResultEnvelope<Detail> }
  | { ok: false; reason: DecodeFailure };

const FORMAT = "1";
const PARAM = "r";
/** The brief's limit for the encoded result. */
export const MAX_ENCODED_LENGTH = 2000;

/** FNV-1a, 32 bit. A plain checksum, not a signature. */
function checksum(text: string): string {
  let hash = 0x811c9dc5;
  const salted = `tape-op:${text}`;
  for (let i = 0; i < salted.length; i++) {
    hash ^= salted.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36);
}

export function encodeResult(result: ResultEnvelope): string {
  const body = toBase64Url(JSON.stringify(result));
  return `${FORMAT}.${body}.${checksum(body)}`;
}

function isGroup(value: unknown): value is object {
  return typeof value === "object" && value !== null;
}

/** Whether a decoded value has every part of a result, with the right types. */
function isEnvelope(value: unknown): value is ResultEnvelope {
  if (!isGroup(value)) return false;
  const result = value as Partial<Record<keyof ResultEnvelope, unknown>>;
  const required =
    typeof result.a === "string" &&
    typeof result.c === "number" &&
    typeof result.t === "number" &&
    typeof result.k === "string" &&
    typeof result.n === "number" &&
    isGroup(result.d);
  const optional =
    (result.w === undefined || typeof result.w === "string") && (result.l === undefined || isGroup(result.l));
  return required && optional;
}

export function decodeResult<Detail = unknown>(encoded: string | null): Decoded<Detail> {
  if (!encoded) return { ok: false, reason: "missing" };
  const [format, body, sum, ...extra] = encoded.split(".");
  if (format !== FORMAT || !body || !sum || extra.length > 0) {
    return { ok: false, reason: "malformed" };
  }
  if (checksum(body) !== sum) return { ok: false, reason: "checksum" };
  try {
    const result: unknown = JSON.parse(fromBase64Url(body));
    if (!isEnvelope(result)) return { ok: false, reason: "malformed" };
    return { ok: true, result: result as ResultEnvelope<Detail> };
  } catch {
    return { ok: false, reason: "malformed" };
  }
}

/** Full address of the result page for a result as it sits in a link, after "r=". */
export function resultUrlOf(encoded: string, siteRoot: string): string {
  return `${siteRoot}result/#${PARAM}=${encoded}`;
}

/** Full address of the result page for a result. */
export function resultUrl(result: ResultEnvelope, siteRoot: string): string {
  return resultUrlOf(encodeResult(result), siteRoot);
}

/**
 * Every result in a block of text: whatever follows "r=" in each link, in order.
 *
 * Loose about the end, so a link that lost its end in copying is still found
 * and can be flagged. Strict about the start, which must be the format number
 * and a dot, so another site's "r=" is not taken for a result.
 */
export function findEncodedResults(text: string): string[] {
  const inText = new RegExp(`[#?&]${PARAM}=(\\d+\\.[A-Za-z0-9_.-]*)`, "g");
  // A link never ends in a dot, dash or underscore, but a sentence or a
  // "_link_" around it may add one.
  return Array.from(text.matchAll(inText), (match) => match[1]!.replace(/[._-]+$/, ""));
}

/**
 * Reads the result from an address. Links made before results carried a name
 * put it after the "?", so that place is still read.
 */
export function readResultParam(address: { search: string; hash: string }): string | null {
  const fromHash = new URLSearchParams(address.hash.replace(/^#/, "")).get(PARAM);
  return fromHash ?? new URLSearchParams(address.search).get(PARAM);
}

export const MAX_NAME_LENGTH = 60;

/** A typed name as it goes into a link: single spaces, no ends, a sane length. */
export function cleanName(typed: string): string {
  return typed.replace(/\s+/g, " ").trim().slice(0, MAX_NAME_LENGTH).trim();
}

/** Six characters, avoiding ones that are easy to misread. */
export function newAttemptCode(): string {
  const alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  const values = crypto.getRandomValues(new Uint8Array(6));
  return Array.from(values, (value) => alphabet[value % alphabet.length]).join("");
}

/** One decimal place is plenty for a result, and keeps the link short. */
export function round1(value: number): number {
  return Math.round(value * 10) / 10;
}
