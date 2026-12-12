/**
 * Debug mode lets the instructor tune a "Feel it" lesson's settings by
 * playing, with no rebuild: add "?debug" and any of these to the address.
 */
import type { FeelItLesson } from "../../foundation/lesson";

/** The lesson with the settings given in the address in place of its own. */
export function withOverrides(lesson: FeelItLesson, params: URLSearchParams): FeelItLesson {
  const copy = structuredClone(lesson);
  const number = (name: string): number | undefined => {
    const value = Number(params.get(name));
    return params.has(name) && Number.isFinite(value) && value > 0 ? value : undefined;
  };
  copy.take.targetBpm = number("bpm") ?? copy.take.targetBpm;
  copy.take.bars = number("bars") ?? copy.take.bars;
  copy.take.beatsPerBar = number("beats") ?? copy.take.beatsPerBar;
  copy.video.cueSec = number("cue") ?? copy.video.cueSec;
  copy.video.stopSec = number("stop") ?? copy.video.stopSec;
  copy.video.fadeMs = number("fade") ?? copy.video.fadeMs;
  copy.scores.tempo.passWithinPct = number("pass") ?? copy.scores.tempo.passWithinPct;
  const [steady, wobbly] = copy.scores.steadiness.bands;
  if (steady) steady.underPct = number("steady") ?? steady.underPct;
  if (wobbly) wobbly.underPct = number("wobbly") ?? wobbly.underPct;
  return copy;
}
