import { describe, expect, it, vi } from "vitest";
import { findLesson, type PlayItLesson } from "../../foundation/lesson";
import { soundCount, type Line } from "./path";
import { randomFrom } from "../../foundation/random";
import { generatePlayers, type OrchestraInputs, type Player } from "./players";
import { advance, newTake, ruinAt, ruinAtEnd, type TakeSoFar } from "./rules";

const lesson = findLesson("week-1/orchestra-night") as PlayItLesson;
const shape = lesson.take;
const points = soundCount(shape);
const perBar = shape.soundPerBar;
const perBeat = perBar / shape.beatsPerBar;

/** A student's line: a slow wave, with a rest of half a bar in every second bar. */
const wave: Line = {
  position: Array.from({ length: points }, (_, j) => 0.5 + 0.4 * Math.sin((j / points) * 4 * Math.PI)),
  sounding: Array.from({ length: points }, (_, j) => (j % (2 * perBar)) / perBar < 1.5),
};

function inputs(over: Partial<OrchestraInputs> = {}): OrchestraInputs {
  return {
    line: wave,
    kind: "free",
    looseness: lesson.orchestra.looseness,
    seed: 1,
    shape,
    orchestra: lesson.orchestra,
    seats: lesson.sound.seats.count,
    rules: lesson.rules,
    ...over,
  };
}

/** Why a player's line would ruin a climb, or nothing: the line is played through the take rules. */
function ruinOf(player: Player): string | undefined {
  let soFar: TakeSoFar = newTake(player.line.position[0]!);
  for (let j = 0; j < points; j++) {
    const moment = { bar: j / perBar, position: player.line.position[j]!, sounding: player.line.sounding[j]! };
    soFar = advance(soFar, moment, lesson.rules, shape);
    const reason = ruinAt("climb", soFar, moment, lesson.rules);
    if (reason) return `${reason} at bar ${(j / perBar + 1).toFixed(2)}`;
  }
  return ruinAtEnd("climb", player.line.position[points - 1]!, lesson.rules);
}

describe("the generator", () => {
  it("makes the lesson's number of players, each with a family, a register, a seat and a line", () => {
    const players = generatePlayers(inputs());
    expect(players).toHaveLength(39);
    for (const player of players) {
      expect(lesson.orchestra.families).toContain(player.family);
      expect(player.family.registers).toContain(player.register);
      expect(player.seat).toBeGreaterThanOrEqual(0);
      expect(player.seat).toBeLessThan(lesson.sound.seats.count);
      expect(player.line.position).toHaveLength(points);
      expect(player.line.sounding).toHaveLength(points);
      expect(player.line.position.every((p) => p >= 0 && p <= 1)).toBe(true);
    }
    expect(new Set(players.map((player) => player.seat)).size).toBe(lesson.sound.seats.count);
  });

  it("gives the same players for the same seed and inputs", () => {
    expect(generatePlayers(inputs({ seed: 77 }))).toEqual(generatePlayers(inputs({ seed: 77 })));
    expect(generatePlayers(inputs({ seed: 77, kind: "climb" }))).toEqual(
      generatePlayers(inputs({ seed: 77, kind: "climb" })),
    );
  });

  it("gives different players for a different seed", () => {
    expect(generatePlayers(inputs({ seed: 77 }))).not.toEqual(generatePlayers(inputs({ seed: 78 })));
  });

  it("never calls Math.random", () => {
    const spy = vi.spyOn(Math, "random");
    generatePlayers(inputs());
    generatePlayers(inputs({ kind: "climb" }));
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it("keeps each player's instrument and seat from the free take to the climb", () => {
    const free = generatePlayers(inputs({ seed: 5 }));
    const climb = generatePlayers(inputs({ seed: 5, kind: "climb" }));
    expect(climb.map((player) => [player.family.id, player.register, player.seat])).toEqual(
      free.map((player) => [player.family.id, player.register, player.seat]),
    );
  });

  it("uses every family across a few seeds", () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 5; seed++) {
      for (const player of generatePlayers(inputs({ seed }))) seen.add(player.family.id);
    }
    expect(seen.size).toBe(lesson.orchestra.families.length);
  });
});

describe("the free take", () => {
  it("has every player silent when the student played nothing", () => {
    const silent: Line = { position: wave.position, sounding: wave.sounding.map(() => false) };
    for (const looseness of [0, 0.5, 1]) {
      const players = generatePlayers(inputs({ line: silent, looseness }));
      expect(players.every((player) => player.line.sounding.every((on) => !on))).toBe(true);
    }
  });

  it("has a tight player sound only where the student sounds, give or take a beat", () => {
    // The student plays bars 9 to 12 only.
    const from = 8 * perBar;
    const to = 12 * perBar;
    const line: Line = { position: wave.position, sounding: wave.sounding.map((_, j) => j >= from && j < to) };
    for (let seed = 1; seed <= 20; seed++) {
      for (const player of generatePlayers(inputs({ line, looseness: 0, seed }))) {
        const first = player.line.sounding.indexOf(true);
        const last = player.line.sounding.lastIndexOf(true);
        if (first < 0) continue;
        expect(first).toBeGreaterThanOrEqual(from - perBeat - 1);
        expect(last).toBeLessThan(to + perBeat + 1);
      }
    }
  });

  it("keeps a tight orchestra close to the student's shape, and lets a scattered one stray", () => {
    const distance = (looseness: number) => {
      let total = 0;
      let count = 0;
      for (let seed = 1; seed <= 10; seed++) {
        for (const player of generatePlayers(inputs({ looseness, seed }))) {
          if (player.habit !== "follows") continue;
          for (let j = 0; j < points; j += 16) total += Math.abs(player.line.position[j]! - wave.position[j]!);
          count += points / 16;
        }
      }
      return total / count;
    };
    expect(distance(0)).toBeLessThan(0.02);
    expect(distance(0.6)).toBeGreaterThan(distance(0) * 3);
  });
});

describe("the looseness dial", () => {
  const following = (looseness: number) => {
    let follows = 0;
    let all = 0;
    for (let seed = 1; seed <= 30; seed++) {
      for (const player of generatePlayers(inputs({ looseness, seed }))) {
        all++;
        if (player.habit === "follows") follows++;
      }
    }
    return follows / all;
  };

  it("has almost every player follow the student's note lengths at the tight end", () => {
    expect(following(0)).toBeGreaterThan(0.85);
  });

  it("has no player follow the student's note lengths at the scattered end", () => {
    expect(following(1)).toBe(0);
  });

  it("has more players with their own note lengths the further it is turned", () => {
    expect(following(0.25)).toBeGreaterThan(following(0.5));
    expect(following(0.5)).toBeGreaterThan(following(0.75));
  });

  it("gives half of the players with their own note lengths one pitch per note", () => {
    let stepped = 0;
    let own = 0;
    for (let seed = 1; seed <= 30; seed++) {
      for (const player of generatePlayers(inputs({ looseness: 1, seed }))) {
        if (player.habit === "held") continue;
        own++;
        // A stepped player holds its pitch through a whole note, so most neighbouring points are equal.
        const same = player.line.position.filter((p, j) => j > 0 && p === player.line.position[j - 1]).length;
        if (same > points * 0.8) stepped++;
      }
    }
    expect(stepped / own).toBeGreaterThan(0.35);
    expect(stepped / own).toBeLessThan(0.65);
  });
});

describe("the climb", () => {
  it("has every player pass the take rules, for many seeds and any looseness", () => {
    for (let seed = 1; seed <= 200; seed++) {
      const looseness = (seed % 11) / 10;
      for (const [index, player] of generatePlayers(inputs({ kind: "climb", seed, looseness })).entries()) {
        expect(ruinOf(player), `seed ${seed}, player ${index}, looseness ${looseness}`).toBeUndefined();
      }
    }
  });

  it("has every player start low and end on its highest note", () => {
    for (const player of generatePlayers(inputs({ kind: "climb", seed: 3 }))) {
      expect(player.line.position[0]).toBeLessThan(0.25);
      expect(player.line.position[points - 1]).toBe(1);
    }
  });

  it("lets a player dip on the way", () => {
    let dips = 0;
    for (let seed = 1; seed <= 10; seed++) {
      for (const player of generatePlayers(inputs({ kind: "climb", seed, looseness: 1 }))) {
        const line = player.line.position;
        let top = 0;
        let deepest = 0;
        for (const p of line) {
          top = Math.max(top, p);
          deepest = Math.max(deepest, top - p);
        }
        if (deepest > 0.02) dips++;
        expect(deepest).toBeLessThanOrEqual(lesson.rules.backDown);
      }
    }
    expect(dips).toBeGreaterThan(0);
  });

  it("does not depend on what the student played", () => {
    const other: Line = { position: wave.position.map(() => 0), sounding: wave.sounding.map(() => true) };
    expect(generatePlayers(inputs({ kind: "climb", seed: 9, line: other }))).toEqual(
      generatePlayers(inputs({ kind: "climb", seed: 9 })),
    );
  });
});

describe("randomFrom", () => {
  it("gives the same numbers for the same seed, all from 0 up to 1", () => {
    const a = randomFrom(42);
    const b = randomFrom(42);
    for (let i = 0; i < 100; i++) {
      const value = a();
      expect(value).toBe(b());
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });
});
