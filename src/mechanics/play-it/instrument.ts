/**
 * The student's instrument: one option picked for each of the lesson's
 * choices, and a name. It is kept apart from the parts played on it, so a
 * later lesson can add a choice. Pure logic.
 */
import type { PlayItLesson, VoiceSettings } from "../../foundation/lesson";

export type InstrumentRules = PlayItLesson["instrument"];

/** An instrument as it is kept, in a results link and in browser storage. */
export interface Instrument {
  /** The option picked for each of the lesson's choices, in the lesson's order, counted from 0. */
  c: number[];
  /** The name the student gave it. */
  n: string;
}

/** The instrument a student starts from: the first option of every choice, and no name yet. */
export function newInstrument(rules: InstrumentRules): Instrument {
  return { c: rules.choices.map(() => 0), n: "" };
}

/** A typed name as it is kept: single spaces, no ends, no longer than the lesson allows. */
export function cleanInstrumentName(typed: string, rules: InstrumentRules): string {
  return typed.replace(/\s+/g, " ").trim().slice(0, rules.nameMaxLength).trim();
}

/** Whether a kept instrument fits the lesson: one known option for every choice. */
export function fitsLesson(instrument: Instrument | undefined, rules: InstrumentRules): instrument is Instrument {
  return (
    instrument !== undefined &&
    Array.isArray(instrument.c) &&
    typeof instrument.n === "string" &&
    instrument.c.length === rules.choices.length &&
    instrument.c.every((option, index) => rules.choices[index]!.options[option] !== undefined)
  );
}

/** The voice the choices add up to: the lesson's starting voice, changed by each picked option. */
export function voiceOf(instrument: Instrument, rules: InstrumentRules): VoiceSettings {
  return rules.choices.reduce<VoiceSettings>(
    (voice, choice, index) => ({ ...voice, ...choice.options[instrument.c[index] ?? 0]?.voice }),
    rules.voice,
  );
}

/** The choices in words, such as "Gently, Dark, Wavering". An option the lesson no longer has is left out. */
export function choiceWords(instrument: Instrument, rules: InstrumentRules): string {
  return rules.choices
    .map((choice, index) => choice.options[instrument.c[index] ?? -1]?.name)
    .filter((name) => name !== undefined)
    .join(", ");
}
