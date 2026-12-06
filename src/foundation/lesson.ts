/**
 * Lesson data: one JSON file per activity under src/lessons. Mechanics hold no
 * content, so a new lesson on an existing mechanic is a new data file.
 */

export interface SteadinessBand {
  key: string;
  label: string;
  /** The band applies below this percentage. The last band has no limit. */
  underPct?: number;
}

export interface FeelItLesson {
  id: string;
  mechanic: "feel-it";
  contentVersion: number;
  title: string;
  intro: string[];
  video: {
    id: string;
    title: string;
    /** Where playback starts. */
    startSec: number;
    /** When the student is told to start tapping. */
    cueSec: number;
    /** When the music stops and the scored taps begin. */
    stopSec: number;
    fadeMs: number;
  };
  take: {
    targetBpm: number;
    targetBpmIsPlaceholder?: boolean;
    beatsPerBar: number;
    bars: number;
    /** Length of the click-track lead-in used when the song is not. */
    clickBars: number;
  };
  tap: { debounceMs: number };
  ruin: { missedOverBeats: number; doubledUnderBeats: number };
  scores: {
    tempo: { passWithinPct: number; rightOnWithinPct: number };
    steadiness: { passKey: string; bands: SteadinessBand[] };
    drift: { heldWithinPct: number };
  };
}

export type Lesson = FeelItLesson;

const files = import.meta.glob<Lesson>("../lessons/**/*.json", {
  eager: true,
  import: "default",
});

const lessons = new Map<string, Lesson>(
  Object.values(files).map((lesson) => [lesson.id, lesson]),
);

export function findLesson(id: string): Lesson | undefined {
  return lessons.get(id);
}

export function allLessons(): Lesson[] {
  return [...lessons.values()];
}

/** Site-relative address of an activity, including the deploy base path. */
export function activityUrl(id: string): string {
  return `${import.meta.env.BASE_URL}${id}/`;
}
