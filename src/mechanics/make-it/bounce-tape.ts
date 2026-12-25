/**
 * Loads the tape of a bounce lesson: its four tracks and the new parts on
 * the shelf. Not pure: it fetches and decodes sound.
 */
import type { FourTrackOptions } from "../../foundation/four-track";
import type { BounceLesson } from "../../foundation/lesson";
import { creditOf, loadStems, stemSetUrl, type StemCredit } from "../../foundation/stems";

/** What the four-track machine needs, and the credit of the recording, if it has one. */
export interface BounceTape extends FourTrackOptions {
  credit: StemCredit | undefined;
}

export async function loadBounceTape(lesson: BounceLesson, siteBase: string, pageUrl: string): Promise<BounceTape> {
  const asked = [...lesson.tracks, ...lesson.extras].map((track) => track.id);
  const stems = await loadStems(stemSetUrl(lesson.stems, siteBase, pageUrl), asked);
  return {
    mains: stems.buffers.slice(0, lesson.tracks.length),
    extras: stems.buffers.slice(lesson.tracks.length),
    seconds: stems.set.seconds,
    loudness: lesson.loudness,
    hissDb: lesson.bounce.hissDb,
    dullHz: lesson.bounce.dullHz,
    credit: creditOf(stems.set),
  };
}
