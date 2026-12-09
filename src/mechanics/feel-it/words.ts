/** Scores in plain words, for the finish screen and the result page. */
import type { FeelItLesson } from "../../foundation/lesson";
import type { RuinReason } from "./scoring";
import type { LeadIn, TakeSummary } from "./summary";

function whole(value: number): string {
  return String(Math.round(Math.abs(value)));
}

export function tempoWords(take: TakeSummary, targetBpm: number): string {
  const detail = `${take.b} against ${targetBpm} beats per minute`;
  if (take.tb === "on") return `Right on the tempo you were given (${detail})`;
  const side = take.b < targetBpm ? "under" : "over";
  const size = take.tb === "near" ? "A little" : "Well";
  return `${size} ${side} the tempo you were given (${detail})`;
}

export function steadinessWords(take: TakeSummary, rules: FeelItLesson["scores"]["steadiness"]): string {
  const label = rules.bands.find((band) => band.key === take.sk)?.label ?? take.sk;
  return `${label} (${take.s}% variation from tap to tap)`;
}

export function driftWords(take: TakeSummary, rules: FeelItLesson["scores"]["drift"]): string {
  if (Math.abs(take.d) < rules.heldWithinPct) return "You held the tempo to the end";
  return `You ${take.d > 0 ? "sped up" : "slowed down"} ${whole(take.d)}% by the end`;
}

export function verdictWords(take: Pick<TakeSummary, "p">): string {
  return take.p ? "Passed" : "Not passed yet";
}

export function leadInWords(leadIn: LeadIn): string {
  return leadIn === "song" ? "the song" : "a click track";
}

export const RUIN_WORDS: Record<RuinReason, string> = {
  missed: "You missed a beat.",
  doubled: "Two taps landed too close together.",
  left: "You left the page.",
};

/** A position in a video as minutes and seconds, such as "1:05" or "0:06.5". */
export function clockWords(seconds: number): string {
  const tenths = Math.round(seconds * 10);
  const minutes = Math.floor(tenths / 600);
  const rest = (tenths % 600) / 10;
  const whole = Math.floor(rest);
  const tenth = Math.round((rest - whole) * 10);
  return `${minutes}:${String(whole).padStart(2, "0")}${tenth ? `.${tenth}` : ""}`;
}

/**
 * Reads a position in a video as a person writes it: "1:05", "0:06.5" or
 * "1:02:03". A bare number is seconds. Undefined if it is not a time.
 */
export function readClock(written: string): number | undefined {
  const parts = written.trim().split(":");
  if (parts.length > 3 || parts.some((part) => !/^\d+(\.\d+)?$/.test(part.trim()))) return undefined;
  const numbers = parts.map(Number);
  // Only the first part may run past 59, and only the last may have a fraction.
  const later = numbers.slice(1);
  const whole = numbers.slice(0, -1).every(Number.isInteger);
  if (!whole || later.some((value) => value >= 60)) return undefined;
  return numbers.reduce((total, value) => total * 60 + value, 0);
}

/** The part of the video the student hears before tapping alone. */
export function clipWords(video: Pick<FeelItLesson["video"], "startSec" | "stopSec">): string {
  return `${clockWords(video.startSec)} to ${clockWords(video.stopSec)}`;
}
