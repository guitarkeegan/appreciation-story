/**
 * What a playback hands to the tone engine: the student's line on their own
 * instrument, close and mostly direct, and every generated player's line
 * from its seat. Pure logic.
 */
import type { PlayItLesson } from "../../foundation/lesson";
import type { PlayedLine } from "../../foundation/tone";
import { voiceOf, type Instrument } from "./instrument";
import type { Line } from "./path";
import type { Player } from "./players";
import type { TakeShape } from "./rules";

export function playedLines(
  lesson: PlayItLesson,
  shape: TakeShape,
  own: { line: Line; instrument: Instrument },
  players: readonly Player[],
): PlayedLine[] {
  const { sound, instrument } = lesson;
  const beatSec = 60 / shape.bpm;
  // However many players there are, together they are about as loud.
  const each = sound.playersLevel / Math.sqrt(Math.max(1, players.length));
  return [
    {
      line: own.line,
      range: instrument,
      voice: voiceOf(own.instrument, instrument),
      level: sound.replayLevel,
    },
    ...players.map((player) => ({
      line: player.line,
      range: player.register,
      voice: { ...player.family, attackSec: player.attackSec, vibratoHz: player.vibratoHz },
      level: each,
      seat: player.seat,
      tuningCents: player.tuningCents,
      brightness: player.brightness,
      strikeSec: player.strikeBeats * beatSec,
    })),
  ];
}

/** How many players there are of each kind, the most common first: for the "How this works" panel. */
export function countBy(players: readonly Player[], nameOf: (player: Player) => string): [string, number][] {
  const counts = new Map<string, number>();
  for (const player of players) counts.set(nameOf(player), (counts.get(nameOf(player)) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}
