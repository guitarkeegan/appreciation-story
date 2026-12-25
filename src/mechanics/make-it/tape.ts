/**
 * Loads the tape of a loop lesson: the tracks on it mixed to one, the tracks
 * that can play over a loop mixed to another, and the recording's bar lines.
 * Not pure: it fetches and decodes sound.
 */
import type { CutLoopLesson, TapeTrack } from "../../foundation/lesson";
import { barLines, mixDown, rmsOf } from "../../foundation/loop-math";
import { dbToGain } from "../../foundation/mix-math";
import { creditOf, loadStems, stemSetUrl, type StemCredit } from "../../foundation/stems";
import type { TapeDeckOptions } from "../../foundation/tape-loop";

export interface LoadedTape {
  deck: TapeDeckOptions;
  /** The bar lines of the recording, in seconds. */
  lines: number[];
  /** The length of the tape in seconds. */
  length: number;
  /** The credit of the recording, if it has one. */
  credit: StemCredit | undefined;
}

export async function loadTape(lesson: CutLoopLesson, siteBase: string, pageUrl: string): Promise<LoadedTape> {
  const asked = [...lesson.tape, ...(lesson.over?.tracks ?? [])];
  const stems = await loadStems(
    stemSetUrl(lesson.stems, siteBase, pageUrl),
    asked.map((track) => track.id),
  );
  const sampleRate = stems.buffers[0]!.sampleRate;
  const frames = Math.min(Math.round(stems.set.seconds * sampleRate), ...stems.buffers.map((buffer) => buffer.length));
  const mixOf = (tracks: readonly TapeTrack[], from: number) =>
    mixDown(
      tracks.map((_, index) => stems.buffers[from + index]!.getChannelData(0).subarray(0, frames)),
      tracks.map((track) => dbToGain(track.db)),
    );
  const tape = mixOf(lesson.tape, 0);
  const over = lesson.over ? mixOf(lesson.over.tracks, lesson.tape.length) : undefined;
  // The tape is brought to the lesson's loudness, and the other tracks keep their level against it.
  const loud = rmsOf(tape);
  const gain = loud > 0 ? lesson.loudness / loud : 1;
  const scaled = (samples: Float32Array) => samples.map((sample) => sample * gain);
  const length = frames / sampleRate;
  return {
    deck: {
      tape: scaled(tape),
      over: over && scaled(over),
      sampleRate,
      fadeSec: lesson.joinFadeMs / 1000,
      previewSec: lesson.previewSec,
    },
    lines: barLines(stems.set.barStarts, length),
    length,
    credit: creditOf(stems.set),
  };
}
