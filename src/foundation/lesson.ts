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

/** A label the student can give a part of a piece. Labels always come from the lesson. */
export interface MapLabel {
  id: string;
  /** The name the student sees. */
  name: string;
  /** One line the student can open to read what the label means. */
  definition: string;
}

export interface MapSection {
  startSec: number;
  endSec: number;
  /** IDs of the labels counted as right. More than one can be. */
  accept: string[];
}

/**
 * One layer of an answer key. A layer of sections is in time order and its
 * sections do not overlap; gaps are allowed. Later weeks add a layer of
 * single moments, and use two layers for parts that overlap.
 */
export interface SectionsLayer {
  kind: "sections";
  items: MapSection[];
}

export type MapLayer = SectionsLayer;

/** Where a piece's sound comes from. Music the app plays itself will be a second kind. */
export interface VideoSource {
  kind: "video";
  id: string;
}

/** One thing to map, with its own answer key: a song, a scene, a lesson video. */
export interface MapPiece {
  id: string;
  title: string;
  source: VideoSource;
  /** Labels offered for this piece only, after the lesson's own. */
  labels: MapLabel[];
  layers: MapLayer[];
}

export interface MapItLesson {
  id: string;
  mechanic: "map-it";
  contentVersion: number;
  title: string;
  intro: string[];
  /** The heading of the step where the student picks a piece. */
  pickPrompt: string;
  labels: MapLabel[];
  pieces: MapPiece[];
}

/**
 * A lesson where the student plays an instrument among generated players.
 * Only what every lesson has, until issue #26 adds the take and its rules.
 */
export interface PlayItLesson {
  id: string;
  mechanic: "play-it";
  contentVersion: number;
  title: string;
  intro: string[];
}

export type Lesson = FeelItLesson | MapItLesson | PlayItLesson;

const files = import.meta.glob<Lesson>("../lessons/**/*.json", {
  eager: true,
  import: "default",
});

const lessons = new Map<string, Lesson>(Object.values(files).map((lesson) => [lesson.id, lesson]));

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
