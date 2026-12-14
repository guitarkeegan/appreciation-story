/**
 * One take, from its count-in to its last bar: it is told the time, where
 * the pitch is and whether the tone sounds, and it says what to show. It
 * keeps the path and applies the take rules. Plain TypeScript: no screen, no
 * clock and no sound, so a whole take can be played through in a test.
 */
import type { PlayItLesson } from "../../foundation/lesson";
import { createRecorder, type Path } from "./path";
import {
  advance,
  barSeconds,
  cueAt,
  endedShort,
  newTake,
  ruinAt,
  ruinAtEnd,
  type Cue,
  type RuinReason,
  type TakeKind,
  type TakeSoFar,
} from "./rules";

/** "empty" is the bars counted with nothing in them: no rules, and nothing is kept. */
export type RunKind = TakeKind | "empty";

export interface TakeView {
  phase: "count-in" | "playing" | "done" | "ruined";
  /** The bar being counted, from 1. In the count-in, 0. */
  bar: number;
  /** The beat of the bar, from 1. 0 in the moment before the count-in's first beat. */
  beat: number;
  /** Bars since the take began. Negative in the count-in. */
  elapsed: number;
  cue?: Cue;
  /** Why the take is ruined. */
  ruin?: RuinReason;
  /** A completed climb that ended a little short of the top. */
  short?: boolean;
}

export interface Take {
  /** `sec` is seconds since the count-in began. Time never goes back: an earlier time is read as the latest one. */
  update(sec: number, position: number, sounding: boolean): TakeView;
  /** The student left the page: the take is ruined, or the counting just stops. */
  leave(): TakeView;
  /** The take as kept, up to now. */
  path(): Path;
  /** What the rules remember, for the debug readout. */
  soFar(): TakeSoFar;
}

export function createTake(kind: RunKind, lesson: PlayItLesson, startPosition: number): Take {
  const { take: shape, rules, cues } = lesson;
  const barSec = barSeconds(shape);
  const beatSec = barSec / shape.beatsPerBar;
  const leadSec = shape.countInBars * barSec;
  const recorder = createRecorder(shape);
  let soFar = newTake(startPosition);
  let lastSec = 0;
  let ended: TakeView | undefined;

  const end = (view: TakeView): TakeView => {
    ended = view;
    return view;
  };

  return {
    update(sec, position, sounding) {
      if (ended) return ended;
      if (sec < 0 && lastSec === 0) return { phase: "count-in", bar: 0, beat: 0, elapsed: -leadSec / barSec };
      lastSec = Math.max(lastSec, sec);
      const elapsed = (lastSec - leadSec) / barSec;
      if (elapsed < 0) {
        const beat = (Math.floor(lastSec / beatSec) % shape.beatsPerBar) + 1;
        return { phase: "count-in", bar: 0, beat, elapsed };
      }
      const beats = Math.floor((lastSec - leadSec) / beatSec);
      const counted = {
        bar: Math.min(shape.bars, Math.floor(beats / shape.beatsPerBar) + 1),
        beat: (beats % shape.beatsPerBar) + 1,
        elapsed: Math.min(shape.bars, elapsed),
      };
      if (kind === "empty") {
        return elapsed >= shape.bars ? end({ phase: "done", ...counted }) : { phase: "playing", ...counted };
      }
      recorder.update(counted.elapsed, position, sounding);
      if (elapsed >= shape.bars) {
        const ruin = ruinAtEnd(kind, position, rules);
        if (ruin) return end({ phase: "ruined", ...counted, ruin });
        return end({ phase: "done", ...counted, short: kind === "climb" && endedShort(position, rules) });
      }
      const moment = { bar: elapsed, position, sounding };
      soFar = advance(soFar, moment, rules, shape);
      const ruin = ruinAt(kind, soFar, moment, rules);
      if (ruin) return end({ phase: "ruined", ...counted, ruin });
      const cue = kind === "climb" ? cueAt(soFar, moment, cues, shape) : undefined;
      return { phase: "playing", ...counted, cue };
    },
    leave() {
      if (ended) return ended;
      const elapsed = (lastSec - leadSec) / barSec;
      const bar = Math.max(0, Math.min(shape.bars, Math.floor(elapsed) + 1));
      return end({ phase: "ruined", bar, beat: 1, elapsed, ruin: "left" });
    },
    path: () => recorder.path(),
    soFar: () => soFar,
  };
}

/** Seconds from the start of the count-in to the end of the last bar. */
export function runSeconds(lesson: PlayItLesson): number {
  return (lesson.take.countInBars + lesson.take.bars) * barSeconds(lesson.take);
}
