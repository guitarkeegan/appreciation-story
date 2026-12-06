/**
 * Results link: the whole result travels inside a web address. Nothing is
 * stored anywhere else.
 *
 * The checksum only discourages casual editing. Anyone who reads this file can
 * forge a result, so results must never be described as secure.
 */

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

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(encoded: string): string {
  const binary = atob(encoded.replace(/-/g, "+").replace(/_/g, "/"));
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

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

export function decodeResult<Detail = unknown>(encoded: string | null): Decoded<Detail> {
  if (!encoded) return { ok: false, reason: "missing" };
  const [format, body, sum, ...extra] = encoded.split(".");
  if (format !== FORMAT || !body || !sum || extra.length > 0) {
    return { ok: false, reason: "malformed" };
  }
  if (checksum(body) !== sum) return { ok: false, reason: "checksum" };
  try {
    const result = JSON.parse(fromBase64Url(body)) as ResultEnvelope<Detail>;
    if (
      typeof result?.a !== "string" ||
      typeof result.c !== "number" ||
      typeof result.t !== "number" ||
      typeof result.k !== "string" ||
      typeof result.n !== "number" ||
      typeof result.d !== "object" ||
      result.d === null
    ) {
      return { ok: false, reason: "malformed" };
    }
    return { ok: true, result };
  } catch {
    return { ok: false, reason: "malformed" };
  }
}

/** Full address of the result page for a result. */
export function resultUrl(result: ResultEnvelope, siteRoot: string): string {
  return `${siteRoot}result/?${PARAM}=${encodeResult(result)}`;
}

export function readResultParam(search: string): string | null {
  return new URLSearchParams(search).get(PARAM);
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
