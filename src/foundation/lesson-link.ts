/**
 * Lesson link: a teacher-made lesson travels inside a web address, as a result
 * does. Nothing is stored anywhere else. The link holds the major version of
 * the lesson format, then the lesson's settings: "#l=1.<settings>".
 *
 * The builder's address also takes the settings as plain JSON, for an AI
 * agent that cannot pack them: "#l=" then the JSON, percent-encoded. Plain
 * JSON carries its major version inside, as "version".
 *
 * This file knows nothing about any one mechanic. Each mechanic reads and
 * checks its own settings.
 */
import { fromBase64Url, toBase64Url } from "./base64url";

const PARAM = "l";

export type LessonLinkFailure = "missing" | "malformed";

export type DecodedLesson =
  /** `major` is undefined when plain JSON does not say which version it is. */
  | { ok: true; major: number | undefined; body: unknown }
  | { ok: false; reason: LessonLinkFailure };

/** The major version that plain JSON says it is, if it says so properly. */
function majorInside(body: unknown): number | undefined {
  const version = typeof body === "object" && body !== null ? (body as { version?: unknown }).version : undefined;
  return typeof version === "number" && Number.isInteger(version) && version > 0 ? version : undefined;
}

function decodePlain(json: string): DecodedLesson {
  try {
    const body: unknown = JSON.parse(json);
    return { ok: true, major: majorInside(body), body };
  } catch {
    return { ok: false, reason: "malformed" };
  }
}

export function encodeLesson(major: number, body: object): string {
  return `${major}.${toBase64Url(JSON.stringify(body))}`;
}

export function decodeLesson(encoded: string | null, options: { plainJson?: boolean } = {}): DecodedLesson {
  if (!encoded) return { ok: false, reason: "missing" };
  if (options.plainJson && encoded.trimStart().startsWith("{")) return decodePlain(encoded);
  const [majorText, packed, ...extra] = encoded.split(".");
  if (!majorText || !/^[1-9]\d*$/.test(majorText) || !packed || extra.length > 0) {
    return { ok: false, reason: "malformed" };
  }
  try {
    return { ok: true, major: Number(majorText), body: JSON.parse(fromBase64Url(packed)) as unknown };
  } catch {
    return { ok: false, reason: "malformed" };
  }
}

/**
 * Plain JSON after "l=", however well it was encoded. An agent may have
 * encoded it fully, partly, twice or not at all, and a chat app may have put a
 * full stop or a bracket after the link, so this takes everything after "l="
 * up to the last "}" and decodes it as far as it will go.
 */
function plainJsonIn(hash: string): string | null {
  const found = /(?:^|&)l=((?:%7B|%257B|\{).*)$/i.exec(hash);
  if (!found) return null;
  let text = found[1]!;
  for (let pass = 0; pass < 2 && /^%(25)?7B/i.test(text); pass++) {
    try {
      text = decodeURIComponent(text);
    } catch {
      break;
    }
  }
  const end = text.lastIndexOf("}");
  return end < 0 ? text : text.slice(0, end + 1);
}

/**
 * Reads the lesson from the part of an address after the "#". Plain JSON is
 * looked for only where `plainJson` allows it, which is the builder.
 */
export function readLessonParam(address: { hash: string }, options: { plainJson?: boolean } = {}): string | null {
  const hash = address.hash.replace(/^#/, "");
  const plain = options.plainJson ? plainJsonIn(hash) : null;
  return plain ?? new URLSearchParams(hash).get(PARAM);
}

/** Full address of the student page for a lesson. */
export function playUrl(encoded: string, siteRoot: string): string {
  return `${siteRoot}play/#${PARAM}=${encoded}`;
}

/** Full address of the builder, filled in with a lesson. */
export function createUrl(encoded: string, siteRoot: string): string {
  return `${siteRoot}create/#${PARAM}=${encoded}`;
}

/** JSON with every object's keys in order, so equal settings give equal text. */
export function stableJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(",")}]`;
  if (typeof value === "object" && value !== null) {
    const entries = Object.entries(value)
      .filter(([, item]) => item !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([key, item]) => `${JSON.stringify(key)}:${stableJson(item)}`);
    return `{${entries.join(",")}}`;
  }
  return JSON.stringify(value);
}

const CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

/** Four characters from the low 20 bits of a 32-bit number. */
function fourChars(hash: number): string {
  let out = "";
  for (let i = 0; i < 4; i++) out += CODE_ALPHABET[(hash >>> (i * 5)) & 31];
  return out;
}

/**
 * The assignment code: a short code worked out from a lesson's settings, such
 * as "7KQ4-M2XP". Any changed setting gives a different code, so a result
 * from a changed lesson is visible to the teacher.
 *
 * It is a fingerprint, not a signature. Anyone who reads this file can work
 * out the code for any settings, so it must never be described as secure.
 */
export function assignmentCode(settings: unknown): string {
  const text = stableJson(settings);
  // Two 32-bit hashes mixed together (the public-domain "cyrb53" scheme).
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const char = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ char, 2654435761);
    h2 = Math.imul(h2 ^ char, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${fourChars(h1 >>> 0)}-${fourChars(h2 >>> 0)}`;
}
