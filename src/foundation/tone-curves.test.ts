import { describe, expect, it } from "vitest";
import { randomFrom } from "./random";
import { curvesFrom, curvesOf, midiHz, positionHz, roomEcho, seatPlaces, type ToneLine } from "./tone-curves";

const range = { lowMidi: 48, highMidi: 84 };

/** A line of `steps` points at one position, sounding where `on` says. */
function line(steps: number, on: (step: number) => boolean, position: (step: number) => number = () => 0.5): ToneLine {
  return {
    position: Array.from({ length: steps }, (_, step) => position(step)),
    sounding: Array.from({ length: steps }, (_, step) => on(step)),
  };
}

describe("pitch", () => {
  it("turns a MIDI note number into hertz", () => {
    expect(midiHz(69)).toBe(440);
    expect(midiHz(57)).toBeCloseTo(220, 6);
  });

  it("counts position in pitch steps, not in hertz", () => {
    expect(positionHz(0, range)).toBeCloseTo(midiHz(48), 6);
    expect(positionHz(1, range)).toBeCloseTo(midiHz(84), 6);
    // Halfway up three octaves is an octave and a half up, not the middle frequency.
    expect(positionHz(0.5, range)).toBeCloseTo(midiHz(66), 6);
    expect(positionHz(1.4, range)).toBeCloseTo(midiHz(84), 6);
  });
});

describe("curvesOf", () => {
  it("gives four curve points for each point of the line, spread over the whole length", () => {
    const curves = curvesOf(
      line(16, () => true),
      { range, level: 0.2, totalSec: 8 },
    );
    expect(curves.hz).toHaveLength(64);
    expect(curves.gain).toHaveLength(64);
    expect(curves.stepSec).toBe(0.125);
  });

  it("draws the pitch straight from each point of the line to the next", () => {
    const rising = line(
      3,
      () => true,
      (step) => step / 2,
    );
    const { hz } = curvesOf(rising, { range, level: 0.2, totalSec: 3 });
    expect(hz[0]).toBeCloseTo(midiHz(48), 3);
    expect(hz[2]).toBeCloseTo(midiHz(57), 3);
    expect(hz[4]).toBeCloseTo(midiHz(66), 3);
    expect(hz[8]).toBeCloseTo(midiHz(84), 3);
  });

  it("is silent in a rest and at the level in a note, and starts and ends in silence", () => {
    const { gain } = curvesOf(
      line(8, (step) => step < 3 || step > 5),
      { range, level: 0.2, totalSec: 8 },
    );
    expect(gain[0]).toBe(0);
    expect(gain[4]).toBeCloseTo(0.2, 6);
    expect(gain[12]).toBe(0);
    expect(gain[23]).toBe(0);
    expect(gain[24]).toBeCloseTo(0.2, 6);
    expect(gain[31]).toBe(0);
  });

  it("swells from a share of the loudness to all of it", () => {
    const { gain } = curvesOf(
      line(100, () => true),
      { range, level: 1, totalSec: 10, swellFrom: 0.3 },
    );
    expect(gain[1]).toBeCloseTo(0.3, 2);
    expect(gain[200]).toBeCloseTo(0.65, 2);
    expect(gain[398]).toBeCloseTo(1, 2);
  });

  it("lets a slow attack swell in and die away, where a fast one starts at once", () => {
    const note = line(40, (step) => step >= 4 && step < 24);
    const fast = curvesOf(note, { range, level: 1, totalSec: 4, attackSec: 0 }).gain;
    const slow = curvesOf(note, { range, level: 1, totalSec: 4, attackSec: 0.3 }).gain;
    // Just after the note starts.
    expect(fast[18]).toBe(1);
    expect(slow[18]).toBeLessThan(0.3);
    // Well into the note.
    expect(slow[90]).toBeGreaterThan(0.9);
    // Just after it stops.
    expect(fast[98]).toBe(0);
    expect(slow[98]).toBeGreaterThan(0.5);
  });

  it("strikes a plucked note, lets it die away, and strikes again while it is held", () => {
    const held = line(80, () => true);
    const { gain } = curvesOf(held, { range, level: 0.1, totalSec: 8, plucked: true, strikeSec: 2 });
    // Strikes fall every 2 seconds: every 80 curve points.
    expect(gain[80]).toBeCloseTo(0.18, 6);
    expect(gain[120]).toBeLessThan(gain[80]! * 0.2);
    expect(gain[160]).toBeCloseTo(0.18, 6);
  });

  it("strikes a plucked note when it starts, wherever that falls", () => {
    const { gain } = curvesOf(
      line(80, (step) => step >= 33),
      { range, level: 0.1, totalSec: 8, plucked: true, strikeSec: 2 },
    );
    expect(gain[131]).toBe(0);
    expect(gain[132]).toBeCloseTo(0.18, 6);
  });
});

describe("curvesFrom", () => {
  const curves = curvesOf(
    line(100, () => true),
    { range, level: 0.2, totalSec: 10 },
  );

  it("gives the rest of the curves from part of the way through, starting in silence", () => {
    const rest = curvesFrom(curves, 0.25);
    expect(rest.hz).toHaveLength(300);
    expect(rest.gain[0]).toBe(0);
    expect(rest.gain[1]).toBeCloseTo(0.2, 6);
    expect(rest.stepSec).toBe(curves.stepSec);
  });

  it("gives the same curves from the start, and always leaves two points", () => {
    expect(curvesFrom(curves, 0)).toBe(curves);
    expect(curvesFrom(curves, 1).hz).toHaveLength(2);
  });
});

describe("roomEcho", () => {
  const [left, right] = roomEcho(8000, 2, randomFrom(1));

  it("lasts as long as asked, for each ear", () => {
    expect(left).toHaveLength(16000);
    expect(right).toHaveLength(16000);
  });

  it("fades away", () => {
    const loudness = (data: Float32Array, from: number, to: number) =>
      Math.sqrt(data.slice(from, to).reduce((sum, value) => sum + value * value, 0) / (to - from));
    expect(loudness(left, 12000, 16000)).toBeLessThan(loudness(left, 1000, 5000) * 0.1);
    expect(left.every(Number.isFinite)).toBe(true);
  });

  it("differs between the ears, and repeats for the same seed", () => {
    expect(left).not.toEqual(right);
    expect(roomEcho(8000, 2, randomFrom(1))[0]).toEqual(left);
  });
});

describe("seatPlaces", () => {
  const seats = { count: 8, nearestM: 1.5, farthestM: 9, arcDeg: 300 };
  const places = seatPlaces(seats);
  const distance = (place: { x: number; front: number }) => Math.hypot(place.x, place.front);

  it("puts the seats between the nearest and the farthest distance, one at each end", () => {
    const distances = places.map(distance).sort((a, b) => a - b);
    expect(distances[0]).toBeCloseTo(1.5, 6);
    expect(distances[7]).toBeCloseTo(9, 6);
    expect(new Set(distances.map((metres) => metres.toFixed(3))).size).toBe(8);
  });

  it("runs the arc from the left, round the front, to the right", () => {
    expect(places[0]!.x).toBeLessThan(0);
    expect(places[7]!.x).toBeGreaterThan(0);
    expect(places[3]!.front).toBeGreaterThan(0);
    expect(places[0]!.front).toBeLessThan(0);
  });

  it("gives each seat its own distance for any number of seats", () => {
    for (const count of [1, 2, 3, 4, 5, 6, 7, 9, 10, 12, 14]) {
      const fars = seatPlaces({ ...seats, count }).map((place) => place.far.toFixed(4));
      expect(new Set(fars).size, `${count} seats`).toBe(count);
    }
  });
});
