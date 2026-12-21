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

/** A number that the looseness dial moves: its value at the tight end and at the scattered end. */
export interface Dial {
  tight: number;
  scattered: number;
}

/** A number picked evenly between two ends. */
export interface Span {
  min: number;
  max: number;
}

/** How a tone is made. Every part is optional where it is used to change another voice. */
export interface VoiceSettings {
  /** The strength of each overtone, the first being the note itself. Left out, the tone is a plain sawtooth. */
  overtones?: number[];
  filter?: "lowpass" | "bandpass";
  cutoffHz: number;
  q?: number;
  /** How far the pitch wavers, in hundredths of a semitone. 0 is a straight tone. */
  vibratoCents: number;
  vibratoHz?: number;
  /** Seconds a note takes to swell in. */
  attackSec: number;
  /** Strikes each note and lets it die away, and strikes again while the note is held. */
  plucked?: boolean;
}

/** One thing the student decides about their instrument, such as how the sound starts. */
export interface InstrumentChoice {
  id: string;
  /** The choice in plain words. */
  question: string;
  /** The musical term for it, shown beside the plain words. */
  term: string;
  /** The first option is the one an instrument starts with. */
  options: { name: string; voice: Partial<VoiceSettings> }[];
}

/** The lowest and highest note an instrument plays, as MIDI note numbers. */
export interface NoteRange {
  lowMidi: number;
  highMidi: number;
}

/** A kind of instrument a generated player may play. */
export interface InstrumentFamily extends VoiceSettings {
  id: string;
  name: string;
  /** The ranges a player of this family may be given. Listing one twice doubles its odds. */
  registers: NoteRange[];
}

/** What a player does with note lengths when it does not follow the student's. */
export type RhythmHabit = "held" | "pulse" | "pattern";

/**
 * The odds the generated players are drawn from. A different lesson is a
 * different set of odds. Positions are fractions of the range, from 0 to 1.
 */
export interface PlayerOdds {
  /** Lead or lag behind the shape, in bars: most players near none, a few this far or further. */
  lagBars: Dial;
  /** How far a player may sit from the shape it follows. */
  wander: Dial;
  /** A player's distance from the shape drifts to a new place this often. */
  driftEveryBars: number;
  /** A slow waver around the line. */
  wobble: { depth: Dial; perBar: Span };
  /** Now and then a player leaves its path for a while, then returns. */
  mutation: { chance: Dial; bars: Span; depth: number };
  /** No two players are quite in tune: up to this many hundredths of a semitone either way. */
  tuningCents: number;
  vibratoHz: Span;
  /** A player's filter is this many times its family's. */
  brightness: Span;
  /** The chance that a player plays its own note lengths. Above 1 means every player. */
  ownRhythm: Dial;
  /** How often each habit is picked, among players with their own note lengths. */
  habits: { habit: RhythmHabit; weight: number }[];
  /** Note lengths, in beats, that a "pulse" player may repeat. */
  pulseBeats: number[];
  /** Note lengths, in beats, that a "pattern" player builds its cell from. */
  cellBeats: number[];
  cellNotes: Span;
  /** The share of each note length that sounds. */
  noteFill: Span;
  /** The chance that a player with its own note lengths holds one pitch for each note. */
  stepped: number;
  /** A player plays only where the student is playing, give or take this many beats. */
  reachBeats: number;
  /** Beats between strikes of a held note, for a plucked instrument. */
  strikeBeats: number[];
  climb: {
    /** How much players differ in where they do most of their climbing. */
    pace: Dial;
    drift: Dial;
    /** The share of each take rule's limit a player may use, so its path never breaks the rule. */
    aheadShare: number;
    dipShare: number;
    /** Before the last bars, a player stays this far below the position that counts as arriving. */
    shortOfArrival: number;
  };
}

/**
 * A lesson where the student builds an instrument and plays it among generated
 * players: once freely, then to a rule. Positions are fractions of the
 * instrument's range, from 0 to 1, counted in pitch steps.
 */
export interface PlayItLesson {
  id: string;
  mechanic: "play-it";
  contentVersion: number;
  title: string;
  intro: string[];
  /** The story text of each step. */
  story: {
    /** Sets up the empty bars. */
    problem: string[];
    /** Before the free take. */
    free: string[];
    /** Before the players take the student's idea. */
    orchestra: string[];
    /** The instruction the players were given, before the climb. */
    climb: string[];
    finish: string[];
  };
  take: {
    bpm: number;
    beatsPerBar: number;
    bars: number;
    countInBars: number;
    /** How often the pitch is kept in a recorded path, per bar. */
    pitchPerBar: number;
    /** How often sounding or not is kept in a recorded path, per bar. */
    soundPerBar: number;
  };
  instrument: NoteRange & {
    nameMaxLength: number;
    /** The voice before the student's choices change it. */
    voice: VoiceSettings;
    choices: InstrumentChoice[];
  };
  controls: {
    /** The key held to sound the tone while the mouse or trackpad moves the pitch. */
    playKey: string;
    /** How far an arrow key moves the pitch. */
    smallStep: number;
    /** How far it moves with the modifier key held. */
    largeStep: number;
    /** Strip heights of finger or pointer travel that cover the whole range. */
    dragSpan: number;
  };
  /** When a take is ruined. Only the silence rule applies to the free take. */
  rules: {
    /** Not started, or not sounding, for longer than this many bars. */
    silentOverBars: number;
    /** Rushing: further ahead of time than this, for longer than `rushOverBars`. */
    rushAhead: number;
    rushOverBars: number;
    /** Arrived: at this position or above. */
    arriveAt: number;
    /** Arrived early: arrived before this bar begins. */
    earlyBeforeBar: number;
    /** Went back down: this far below the highest point so far. */
    backDown: number;
    /** Did not arrive: below this when the last bar ends. */
    endBelow: number;
  };
  /** Text cues in the climb. They guide the student and fail nothing. */
  cues: {
    /** Falling behind: further behind time than this. */
    behind: number;
    /** Heading down: further below the highest point than this. */
    headingDown: number;
    /** The bars left and the height reached are shown for this many final bars. */
    countdownBars: number;
  };
  sound: {
    /** Loudness of the student's tone in the free take, from 0 to 1. */
    ownLevel: number;
    /** Its loudness in the climb, at the first bar and at the last. */
    climbLevel: { from: number; to: number };
    /** Loudness of the student's line in a playback. */
    replayLevel: number;
    /** Loudness of all the players together in a playback. */
    playersLevel: number;
    /** In the climb's playback every line swells from this share of its loudness to all of it. */
    swellFrom: number;
    room: {
      /** How much of the room is heard, from 0 to 1. */
      level: number;
      /** Seconds the echo lasts. */
      seconds: number;
      /** The share of the student's own tone sent to the room. */
      ownSend: number;
    };
    /** The places the players share, in an arc around the listener. */
    seats: { count: number; nearestM: number; farthestM: number; arcDeg: number };
  };
  orchestra: {
    players: number;
    /** Where the looseness dial starts, from 0 (tight) to 1 (scattered). */
    looseness: number;
    families: InstrumentFamily[];
    odds: PlayerOdds;
  };
}

/** A track of a stem set that gets a fader, and the name the student sees on it. */
export interface MixTrack {
  /** The track's ID in the stem set. */
  id: string;
  name: string;
}

/** The level of each track, in decibels, by track ID. */
export type MixLevels = Record<string, number>;

/**
 * A round where the student moves faders until their mix matches a target.
 * Other kinds of round, such as picking one of two, come with later weeks.
 */
export interface MatchRound {
  kind: "match";
  /** What the student is asked to do, in the story's words. */
  prompt: string;
  /** The mix to be matched. It is heard and never shown. */
  target: MixLevels;
  /**
   * The tracks whose faders the student cannot move, by track ID. Each sits
   * on its target, and the other tracks are measured against them. Every
   * other fader starts at the bottom, where its track is silent. Left out,
   * every fader moves.
   */
  locked?: string[];
}

/**
 * A lesson where the student hears one thing two ways and works on the
 * difference. Its sound is a stem set, which the app plays itself.
 */
export interface CompareItLesson {
  id: string;
  mechanic: "compare-it";
  contentVersion: number;
  title: string;
  intro: string[];
  /** Where the stem set's description file is: a path on this site, or a full address elsewhere. */
  stems: string;
  /** The tracks that get a fader, in fader order. */
  tracks: MixTrack[];
  /** What the two mixes are called on the switch between them. */
  mixNames: { target: string; mine: string };
  /** The ends of a fader. At the very bottom its track is silent, and no target sits there. */
  fader: { minDb: number; maxDb: number; stepDb: number };
  /** A track matches when it is within this many decibels of the target, measured against the other tracks. */
  matchWithinDb: number;
  /** The loudness both mixes are brought to, as a share of full scale, so that only the balance differs. */
  evenLoudness: number;
  rounds: MatchRound[];
  /** Shown once every round is matched. */
  finish: string[];
}

/** A track of a stem set and the level it plays at, in decibels. */
export interface TapeTrack {
  /** The track's ID in the stem set. */
  id: string;
  db: number;
}

/** What a loop is sent through. Every part has a value that does nothing: the plain loop. */
export interface LoopChain {
  /** The tape runs backwards. */
  reverse: boolean;
  /** The speed of the tape: 1 is normal, 2 is double. Pitch and tempo change together. */
  rate: number;
  /** How loud the first repeat of the tape echo is, from 0 (no echo) to 1. */
  echo: number;
  /** The time between repeats. */
  echoSec: number;
  /** How much of each repeat goes round again, from 0 to less than 1. */
  echoFeedback: number;
  /** How deep the rotating speaker's wobble is, from 0 (no speaker) to 1. */
  spin: number;
  /** How many times a second the speaker turns. */
  spinHz: number;
}

/** One way of treating a loop, such as playing it backwards. */
export interface LoopTreatment {
  id: string;
  /** The treatment in plain words. */
  name: string;
  /** The first option is the plain loop. Each option names the parts of the chain it changes. */
  options: { name: string; chain: Partial<LoopChain> }[];
}

/**
 * The first kind of "Make it" lesson, a tape loop: the student cuts a length
 * of tape by ear so that it repeats in time, then treats it.
 */
export interface CutLoopLesson {
  id: string;
  mechanic: "make-it";
  kind: "loop";
  contentVersion: number;
  title: string;
  intro: string[];
  /** Where the stem set's description file is: a path on this site, or a full address elsewhere. */
  stems: string;
  /** The tracks that are on the tape the student cuts, mixed to one. */
  tape: TapeTrack[];
  /** Tracks the student can bring in over a finished loop, and what the switch calls them. */
  over?: { name: string; tracks: TapeTrack[] };
  /** How loud the tape plays, as a share of full scale. */
  loudness: number;
  /** The loop lengths that pass, in bars. */
  bars: number[];
  /** A loop passes when its length is within this many milliseconds of one of those. */
  withinMs: number;
  /** How far one press moves an end of the loop, in milliseconds. */
  nudgeMs: { small: number; large: number };
  /** The shortest loop the handles allow. */
  minLoopSec: number;
  /** How long the end of the loop takes to fade into its start. */
  joinFadeMs: number;
  /** After an end moves, the loop plays from this long before the join, so the join is heard at once. */
  previewSec: number;
  /** What the student is asked to do while cutting. */
  cutting: string[];
  /** Shown once the loop passes, above the treatments. */
  treating: string[];
  treatments: LoopTreatment[];
  /** Shown once the loop passes, above the hand-in step. */
  finish: string[];
}

/** A question with one right answer. A wrong answer can be tried again. */
export interface ChoiceQuestion {
  prompt: string;
  options: string[];
  /** Which option is right, counting from 0. */
  correct: number;
  /** Said after a wrong answer and after the right one. */
  wrong: string;
  right: string;
}

/**
 * The second kind of "Make it" lesson, a bounce: the student balances a full
 * four-track tape, mixes it onto one track to make room, adds new parts, and
 * then finds the first mix can no longer be changed.
 *
 * In the band's lines, "{track}" stands for the name of the instrument the
 * band asks for.
 */
export interface BounceLesson {
  id: string;
  mechanic: "make-it";
  kind: "bounce";
  contentVersion: number;
  title: string;
  intro: string[];
  /** Where the stem set's description file is: a path on this site, or a full address elsewhere. */
  stems: string;
  /** The tracks the tape is full of, in fader order. */
  tracks: MixTrack[];
  /** The new parts on the shelf, which can go on the tracks the bounce frees. */
  extras: MixTrack[];
  /** The ends of a fader, and where it starts. At the very bottom its track is silent. */
  fader: { minDb: number; maxDb: number; stepDb: number; startDb: number };
  /** How loud the tape plays with every fader at 0 dB, as a share of full scale. */
  loudness: number;
  /** What a bounce does to the sound: the hiss it adds, in decibels, and the pitch above which it dulls the sound. */
  bounce: { hissDb: number; dullHz: number };
  /** How many new parts the student must add before the band will listen. */
  minOverdubs: number;
  /** Which instrument the band asks to have louder. "quietest" is the one the student set lowest, the first of them in a tie. */
  request: { rule: "quietest" };
  /** The story, one part for each point in the activity. */
  words: {
    /** The tape is full, and the student sets a balance. */
    balance: string[];
    /** After the bounce: the shelf of new parts. */
    overdub: string[];
    /** The band asks for one instrument to be louder. */
    request: string[];
    /** After the student has moved the one fader: that is not what the band asked for. */
    pushed: string[];
    /** The student went back: balance the tape again. */
    again: string[];
    /** The second mix, which the band accepts. */
    accepted: string[];
    /** The student chose to live with the mix. */
    lived: string[];
  };
  question: ChoiceQuestion;
  /** A question answered in the student's own words. It has no wrong answer. */
  written: { prompt: string; maxChars: number };
  /** Shown once both questions are answered. */
  finish: string[];
}

/** A lesson where the student makes something inside tight limits. Each kind is its own activity. */
export type MakeItLesson = CutLoopLesson | BounceLesson;

export type Lesson = FeelItLesson | MapItLesson | PlayItLesson | CompareItLesson | MakeItLesson;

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
