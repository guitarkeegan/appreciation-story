/** What the "Play it" mechanic says in plain words: why a take is ruined, the cues and how to play. */
import type { PlayItLesson } from "../../foundation/lesson";
import type { Cue, RuinReason } from "./rules";
import type { StripSource } from "./strip-input";

export const RUIN_WORDS: Record<RuinReason, string> = {
  "not-started": "You did not start playing.",
  silent: "You were silent for too long.",
  rushing: "You climbed too fast.",
  early: "You reached the top too early.",
  down: "You went back down too far.",
  short: "You did not reach the top in time.",
  left: "You left the page.",
};

/** What to do about it next time, in one line. */
export function ruinAdvice(reason: RuinReason, lesson: PlayItLesson): string {
  const { rules, take } = lesson;
  switch (reason) {
    case "not-started":
    case "silent":
      return `A rest can last up to ${rules.silentOverBars} bars.`;
    case "rushing":
      return "Spread the climb over all of the bars.";
    case "early":
      return `Arrive at the top in the last ${take.bars - rules.earlyBeforeBar + 1} bars, not before.`;
    case "down":
      return "You may dip a little on the way, as long as you rise overall.";
    case "short":
      return `Be near the top when bar ${take.bars} ends.`;
    case "left":
      return "Stay on this page until the take is over.";
  }
}

export function cueWords(cue: Cue | undefined): string {
  if (!cue) return "";
  if (cue.kind === "behind") return "You won't make it at this pace";
  if (cue.kind === "down") return "Heading down. Keep climbing overall";
  return `${cue.barsLeft} ${cue.barsLeft === 1 ? "bar" : "bars"} left. You are ${cue.percent}% of the way up`;
}

/**
 * A key for a cue that changes only when the cue should be said again to a
 * screen reader: the countdown is said once a bar, not each time the height changes.
 */
export function cueKey(cue: Cue | undefined): string {
  if (!cue) return "";
  return cue.kind === "countdown" ? `countdown:${cue.barsLeft}` : cue.kind;
}

/** How to play, for what the student is playing on. */
export function controlWords(source: StripSource, controls: PlayItLesson["controls"]): string[] {
  if (source === "touch") {
    return [
      "Hold the strip to sound your instrument, and drag up and down to change the note. Lift your finger for a rest.",
      "The note moves by how far you drag, wherever you touch the strip.",
    ];
  }
  const keys =
    "Keyboard only: the up and down arrow keys change the note, with Shift for bigger steps, and the space bar starts and stops the sound.";
  return [
    `Hold the ${controls.playKey} key to sound your instrument. While you hold it, move the mouse or trackpad up and down to change the note. Let go of the key for a rest.`,
    keys,
  ];
}

/** How far up the range a position is, as a screen reader says it. */
export function heightWords(position: number): string {
  return `${Math.round(position * 100)}% of the way up`;
}
