/**
 * The generated players: the orchestra around the student. Each player is
 * made by rules and chance from the odds in the lesson data. No AI model is
 * used. A seed makes the result repeatable: the same seed and inputs always
 * give the same players, so the instructor hears what the student heard.
 *
 * Pure logic, with no content of its own: the families, the odds and the
 * number of players all come from the lesson.
 */
import type { Dial, InstrumentFamily, NoteRange, PlayItLesson, RhythmHabit, Span } from "../../foundation/lesson";
import type { Line } from "./path";
import type { TakeKind, TakeRules, TakeShape } from "./rules";

export interface Player {
  family: InstrumentFamily;
  /** The lowest and highest note this player plays. Its line runs between them. */
  register: NoteRange;
  /** Which seat it sits in, counted from 0. Players share seats. */
  seat: number;
  /** Its pitch and when it sounds, on the same grid as the student's line. */
  line: Line;
  /** "follows" plays the student's note lengths. The others are the player's own. */
  habit: "follows" | RhythmHabit;
  /** How far out of tune it is, in hundredths of a semitone. */
  tuningCents: number;
  vibratoHz: number;
  /** Its filter is this many times its family's. */
  brightness: number;
  /** Seconds its notes take to swell in: its family's, shortened if it plays short notes. */
  attackSec: number;
  /** Beats between strikes of a held note, for a plucked instrument. */
  strikeBeats: number;
}

export interface OrchestraInputs {
  /** The student's take. In a free take the players follow its shape. */
  line: Line;
  kind: TakeKind;
  /** From 0 (tight) to 1 (scattered). */
  looseness: number;
  seed: number;
  shape: TakeShape;
  orchestra: PlayItLesson["orchestra"];
  /** How many seats the players share. */
  seats: number;
  /** The take rules. Every climbing player's path obeys them. */
  rules: TakeRules;
}

type Random = () => number;

/** A small repeatable generator of numbers from 0 up to 1 (the public-domain "mulberry32"). */
export function randomFrom(seed: number): Random {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Each player draws from its own stream, so one more player changes none of the others. */
function randomForPlayer(seed: number, index: number): Random {
  return randomFrom(Math.imul(seed, 0x9e3779b1) ^ Math.imul(index + 1, 0x85ebca6b));
}

const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));

/** Bell-shaped around 0: most draws are near it, and none is beyond 3 either way. */
const bell = (random: Random) => (random() + random() + random() - 1.5) / 0.5;

const between = (span: Span, random: Random) => span.min + (span.max - span.min) * random();

function pick<T>(items: readonly T[], random: Random): T {
  return items[Math.min(items.length - 1, Math.floor(random() * items.length))]!;
}

function pickHabit(habits: PlayItLesson["orchestra"]["odds"]["habits"], random: Random): RhythmHabit {
  const total = habits.reduce((sum, { weight }) => sum + weight, 0);
  let at = random() * total;
  for (const { habit, weight } of habits) {
    if (at < weight) return habit;
    at -= weight;
  }
  return habits[habits.length - 1]!.habit;
}

/** A slow drift between -1 and 1, heading for a new place every `every` grid points. */
function drifting(random: Random, points: number, every: number): (index: number) => number {
  const targets: number[] = [];
  for (let i = 0; i <= Math.ceil(points / every) + 1; i++) targets.push(random() * 2 - 1);
  return (index) => {
    const x = index / every;
    const k = Math.floor(x);
    const ease = (1 - Math.cos((x - k) * Math.PI)) / 2;
    return targets[k]! * (1 - ease) + targets[k + 1]! * ease;
  };
}

/**
 * Bends a climbing path until it obeys the take rules: never far ahead of
 * time, not at the top before arriving is allowed, never far below its own
 * highest point, and at the top when the last bar ends. A player may still
 * dip on the way, as a student may.
 */
function obeyRules(position: number[], inputs: OrchestraInputs): void {
  const { rules, shape, orchestra } = inputs;
  const { aheadShare, dipShare, shortOfArrival } = orchestra.odds.climb;
  const points = position.length;
  const perBar = points / shape.bars;
  const ahead = rules.rushAhead * aheadShare;
  // The last grid point before arriving is allowed.
  let turn = -1;
  let top = 0;
  for (let j = 0; j < points; j++) {
    const early = j / perBar < rules.earlyBeforeBar - 1;
    if (early) turn = j;
    const cap = Math.min(j / points + ahead, early ? rules.arriveAt - shortOfArrival : 1);
    const capped = Math.min(position[j]!, cap);
    top = Math.max(top, capped);
    position[j] = Math.max(capped, top - rules.backDown * dipShare);
  }
  // From there to the end, at least a straight line to the top.
  const from = Math.max(0, turn);
  const start = position[from]!;
  for (let j = from + 1; j < points; j++) {
    const line = start + ((1 - start) * (j - from)) / Math.max(1, points - 1 - from);
    position[j] = Math.max(position[j]!, line);
  }
}

/** A player's own note lengths, in place of the student's. */
interface Rhythm {
  habit: RhythmHabit;
  /** The note lengths it repeats, in beats. */
  cell: number[];
  /** The share of each note length that sounds. */
  fill: number;
  /** Holds one pitch for each note, where the others slide. */
  stepped: boolean;
}

/** Rewrites a line with a player's own note lengths. It plays only where the line sounded, give or take the reach. */
function applyRhythm(line: Line, rhythm: Rhythm, pointsPerBeat: number, reachBeats: number): void {
  const { position, sounding } = line;
  const points = position.length;
  const count = [0];
  for (let j = 0; j < points; j++) count.push(count[j]! + (sounding[j] ? 1 : 0));
  const reach = Math.round(reachBeats * pointsPerBeat);
  const active = (j: number) => count[Math.min(points, j + reach + 1)]! - count[Math.max(0, j - reach)]! > 0;
  if (rhythm.habit === "held") {
    for (let j = 0; j < points; j++) sounding[j] = active(j);
    return;
  }
  const cycle = rhythm.cell.reduce((sum, length) => sum + length, 0);
  let held = position[0]!;
  for (let j = 0; j < points; j++) {
    // Beats into the repeating cell, then into the note of the cell that is playing.
    let into = (j / pointsPerBeat) % cycle;
    let length = rhythm.cell[0]!;
    for (const next of rhythm.cell) {
      length = next;
      if (into < next) break;
      into -= next;
    }
    if (into * pointsPerBeat < 1) held = position[j]!;
    if (rhythm.stepped) position[j] = held;
    sounding[j] = into < length * rhythm.fill && active(j);
  }
}

/** One player's traits and line. */
function makePlayer(index: number, inputs: OrchestraInputs): Player {
  const { line, kind, shape, orchestra } = inputs;
  const { odds } = orchestra;
  const random = randomForPlayer(inputs.seed, index);
  const loose = clamp(inputs.looseness);
  const dial = (d: Dial) => d.tight + (d.scattered - d.tight) * loose;
  const climb = kind === "climb";
  const points = line.position.length;
  const perBar = points / shape.bars;
  const perBeat = perBar / shape.beatsPerBar;

  // Every trait is drawn in the same order whatever the kind of take, so a
  // player keeps its instrument and seat from the free take to the climb.
  const family = pick(orchestra.families, random);
  const register = pick(family.registers, random);
  const tuningCents = (random() * 2 - 1) * odds.tuningCents;
  const vibratoHz = between(odds.vibratoHz, random);
  const brightness = between(odds.brightness, random);
  const strikeBeats = pick(odds.strikeBeats, random);
  const lag = Math.round(bell(random) * dial(odds.lagBars) * perBar);
  const wanderBy = dial(odds.wander) * random();
  const drift = drifting(random, points, Math.max(1, odds.driftEveryBars * perBar));
  const wobbleDepth = random() * dial(odds.wobble.depth);
  const wobblePerBar = between(odds.wobble.perBar, random);
  const mutates = random() < dial(odds.mutation.chance);
  const mutateAt = Math.floor(random() * points);
  const mutateLength = Math.max(1, Math.round(between(odds.mutation.bars, random) * perBar));
  const mutateBy = (random() * 2 - 1) * odds.mutation.depth;
  const pace = Math.exp(bell(random) * dial(odds.climb.pace));
  const ownRhythm = random() < dial(odds.ownRhythm);
  const habit = pickHabit(odds.habits, random);
  const pulse = pick(odds.pulseBeats, random);
  const cellNotes = Math.round(between(odds.cellNotes, random));
  const mixed = Array.from({ length: Math.max(1, Math.round(odds.cellNotes.max)) }, () => pick(odds.cellBeats, random));
  const fill = between(odds.noteFill, random);
  const stepped = random() < odds.stepped;

  const position: number[] = [];
  const sounding: boolean[] = [];
  for (let j = 0; j < points; j++) {
    const from = clamp(j - lag, 0, points - 1);
    let p = climb
      ? (j / Math.max(1, points - 1)) ** pace + dial(odds.climb.drift) * drift(j)
      : line.position[from]! + wanderBy * drift(j);
    p += wobbleDepth * Math.sin((j / perBar) * wobblePerBar * 2 * Math.PI);
    if (mutates && j >= mutateAt && j < mutateAt + mutateLength) {
      p += mutateBy * Math.sin(((j - mutateAt) / mutateLength) * Math.PI);
    }
    position.push(clamp(p));
    // In a climb a player plays all the way up, unless it has note lengths of its own.
    sounding.push(climb ? true : line.sounding[from]!);
  }
  if (climb) obeyRules(position, inputs);

  const own: Line = { position, sounding };
  let attackSec = family.attackSec;
  if (ownRhythm) {
    const cell = habit === "pulse" ? [pulse] : mixed.slice(0, Math.max(1, cellNotes));
    // A climbing player slides, so its path stays inside the take rules.
    applyRhythm(own, { habit, cell, fill, stepped: stepped && !climb }, perBeat, odds.reachBeats);
    // A slow-starting instrument must still speak on a short note.
    if (habit !== "held") attackSec = Math.min(attackSec, (Math.min(...cell) * fill * 60 * 0.3) / shape.bpm);
  }

  return {
    family,
    register,
    seat: index % Math.max(1, inputs.seats),
    line: own,
    habit: ownRhythm ? habit : "follows",
    tuningCents,
    vibratoHz,
    brightness,
    attackSec,
    strikeBeats,
  };
}

/** The players for one take. The same inputs always give the same players. */
export function generatePlayers(inputs: OrchestraInputs): Player[] {
  return Array.from({ length: inputs.orchestra.players }, (_, index) => makePlayer(index, inputs));
}
