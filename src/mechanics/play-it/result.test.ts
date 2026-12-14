import { describe, expect, it } from "vitest";
import { findLesson, type PlayItLesson } from "../../foundation/lesson";
import { decodeResult, encodeResult, MAX_ENCODED_LENGTH } from "../../foundation/result-link";
import { choiceWords, cleanInstrumentName, fitsLesson, newInstrument, voiceOf } from "./instrument";
import { encodePath, pitchCount, soundCount, type Path } from "./path";
import { fitProgress, newProgress, passed, readPlayResult, toEnvelope, verdictWords, type Progress } from "./result";

const lesson = findLesson("week-1/orchestra-night") as PlayItLesson;
const shape = lesson.take;

/** A busy path: the pitch moves all the time and the tone starts and stops as often as it can. */
function busyPath(phase: number): Path {
  return {
    pitch: Array.from(
      { length: pitchCount(shape) },
      (_, index) => Math.round(127 + 127 * Math.sin(index + phase)) / 255,
    ),
    sound: Array.from({ length: soundCount(shape) }, (_, slot) => (slot + phase) % 2 === 0),
  };
}

const free = busyPath(0);
const climb = busyPath(1);
const instrument = { c: [1, 1, 1], n: "W".repeat(lesson.instrument.nameMaxLength) };

function finished(over: Partial<Progress> = {}): Progress {
  return {
    ...newProgress("ABC234", 999_999, lesson),
    takes: 12,
    instrument,
    free: encodePath(free),
    climb: encodePath(climb),
    t: 1_800_000_000,
    ...over,
  };
}

const LONG_NAME = "N".repeat(60);

describe("the instrument", () => {
  it("starts from the first option of each of the lesson's three choices", () => {
    expect(newInstrument(lesson.instrument)).toEqual({ c: [0, 0, 0], n: "" });
  });

  it("adds the picked options up into a voice", () => {
    const start = voiceOf(newInstrument(lesson.instrument), lesson.instrument);
    const changed = voiceOf(instrument, lesson.instrument);
    expect(changed.attackSec).toBeGreaterThan(start.attackSec);
    expect(changed.cutoffHz).toBeLessThan(start.cutoffHz);
    expect(start.vibratoCents).toBe(0);
    expect(changed.vibratoCents).toBeGreaterThan(0);
  });

  it("says its choices in the lesson's words", () => {
    expect(choiceWords(instrument, lesson.instrument)).toBe("Gently, Dark, Wavering");
  });

  it("keeps a name to the length the lesson allows", () => {
    expect(cleanInstrumentName("  my   loud\tthing ", lesson.instrument)).toBe("my loud thing");
    expect(cleanInstrumentName("x".repeat(100), lesson.instrument)).toHaveLength(lesson.instrument.nameMaxLength);
  });

  it("does not fit the lesson when a choice is missing or unknown", () => {
    expect(fitsLesson(instrument, lesson.instrument)).toBe(true);
    expect(fitsLesson({ c: [0, 0], n: "" }, lesson.instrument)).toBe(false);
    expect(fitsLesson({ c: [0, 0, 7], n: "" }, lesson.instrument)).toBe(false);
    expect(fitsLesson(undefined, lesson.instrument)).toBe(false);
  });
});

describe("toEnvelope", () => {
  it("gives nothing until both takes are done and there is a name", () => {
    expect(toEnvelope(lesson, finished({ climb: undefined }), false, "Ada")).toBeUndefined();
    expect(toEnvelope(lesson, finished({ free: undefined }), false, "Ada")).toBeUndefined();
    expect(toEnvelope(lesson, finished({ instrument: undefined }), false, "Ada")).toBeUndefined();
    expect(toEnvelope(lesson, finished({ instrument: { c: [0, 0, 0], n: "" } }), false, "Ada")).toBeUndefined();
    expect(toEnvelope(lesson, finished(), false, "")).toBeUndefined();
    expect(passed(finished())).toBe(true);
    expect(passed(finished({ climb: undefined }))).toBe(false);
  });

  it("fits two parts, the longest names and a debug mark inside the limit for a link", () => {
    const envelope = toEnvelope(lesson, finished({ climbShort: true }), true, LONG_NAME)!;
    expect(encodeResult(envelope).length).toBeLessThan(MAX_ENCODED_LENGTH);
  });

  it("holds the instrument, the parts as a list, the looseness, the takes and the seed", () => {
    const envelope = toEnvelope(lesson, finished({ loose: 70 }), false, "Ada")!;
    expect(envelope.n).toBe(12);
    expect(envelope.d.i).toEqual([instrument]);
    expect(envelope.d.p.map((part) => [part.i, part.k])).toEqual([
      [0, "f"],
      [0, "c"],
    ]);
    expect(envelope.d.l).toBe(70);
    expect(envelope.d.s).toBe(999_999);
  });
});

describe("readPlayResult", () => {
  const through = (progress: Progress, debug = false) => {
    const decoded = decodeResult(encodeResult(toEnvelope(lesson, progress, debug, "Ada")!));
    if (!decoded.ok) throw new Error(decoded.reason);
    return readPlayResult(decoded.result)!;
  };

  it("reads back both paths exactly as they were played", () => {
    const read = through(finished({ loose: 70 }));
    expect(read.parts.map((part) => part.kind)).toEqual(["free", "climb"]);
    expect(read.parts[0]!.path).toEqual(free);
    expect(read.parts[1]!.path).toEqual(climb);
    expect(read.complete).toBe(true);
    expect(read.short).toBe(false);
    expect(read.takes).toBe(12);
    expect(read.looseness).toBe(0.7);
    expect(read.seed).toBe(999_999);
    expect(read.instrument).toEqual(instrument);
    expect(read.instrumentWords).toBe("Gently, Dark, Wavering");
    expect(read.shape).toEqual({ bpm: 80, beatsPerBar: 4, bars: 24, pitchPerBar: 4, soundPerBar: 64 });
    expect(read.test).toBe(false);
    expect(read.earlier).toBe(false);
    expect(verdictWords(read)).toBe("Complete: both takes played");
  });

  it("says when the climb ended short of the top", () => {
    const read = through(finished({ climbShort: true }));
    expect(read.short).toBe(true);
    expect(verdictWords(read)).toBe("Complete: the climb ended a little short of the top");
  });

  it("marks a result made in debug mode as a test, and an older one as earlier", () => {
    expect(through(finished(), true).test).toBe(true);
    const envelope = toEnvelope(lesson, finished(), false, "Ada")!;
    expect(readPlayResult({ ...envelope, c: lesson.contentVersion - 1 })!.earlier).toBe(true);
  });

  it("reads a result with one part as not complete", () => {
    const envelope = toEnvelope(lesson, finished(), false, "Ada")!;
    const read = readPlayResult({ ...envelope, d: { ...envelope.d, p: envelope.d.p.slice(0, 1) } })!;
    expect(read.complete).toBe(false);
    expect(verdictWords(read)).toBe("Not complete: a take is missing");
  });

  it("reads a result with a third part on a second instrument", () => {
    const envelope = toEnvelope(lesson, finished(), false, "Ada")!;
    const other = { c: [0, 0, 0], n: "Second" };
    const more = {
      ...envelope.d,
      i: [instrument, other],
      p: [...envelope.d.p, { i: 1, k: "f" as const, d: encodePath(free) }],
    };
    const read = readPlayResult({ ...envelope, d: more })!;
    expect(read.parts).toHaveLength(3);
    expect(read.parts[2]!.instrument).toEqual(other);
    expect(read.instrument).toEqual(instrument);
  });

  it("reads paths by the take they were played in, not by the lesson as it is now", () => {
    const short: Path = {
      pitch: [0, 0.2, 0.4, 0.8, 1],
      sound: Array.from({ length: 16 }, (_, slot) => slot % 3 === 0),
    };
    const envelope = toEnvelope(lesson, finished({ free: encodePath(short), climb: encodePath(short) }), true, "Ada")!;
    const read = readPlayResult({ ...envelope, d: { ...envelope.d, tk: [120, 4, 1, 4, 16] } })!;
    expect(read.parts[0]!.path).toEqual(short);
    expect(read.shape.bars).toBe(1);
  });

  it("gives nothing for another mechanic's result or a damaged one", () => {
    const envelope = toEnvelope(lesson, finished(), false, "Ada")!;
    expect(readPlayResult({ ...envelope, a: "week-1/find-the-tempo" })).toBeUndefined();
    expect(readPlayResult({ ...envelope, d: {} })).toBeUndefined();
    expect(readPlayResult({ ...envelope, d: { ...envelope.d, p: [] } })).toBeUndefined();
    const cut = { ...envelope.d, p: [{ ...envelope.d.p[0]!, d: envelope.d.p[0]!.d.slice(8) }] };
    expect(readPlayResult({ ...envelope, d: cut })).toBeUndefined();
    const noInstrument = { ...envelope.d, p: [{ ...envelope.d.p[0]!, i: 3 }] };
    expect(readPlayResult({ ...envelope, d: noInstrument })).toBeUndefined();
  });
});

describe("fitProgress", () => {
  it("keeps progress that fits the lesson as it is", () => {
    const kept = finished({ climbShort: true });
    expect(fitProgress(kept, lesson)).toEqual(kept);
  });

  it("gives nothing for what is not progress", () => {
    expect(fitProgress(undefined, lesson)).toBeUndefined();
    expect(fitProgress({} as Progress, lesson)).toBeUndefined();
  });

  it("drops a take the lesson can no longer read, and keeps the count of takes", () => {
    const fitted = fitProgress(finished({ climb: "AAAA" }), lesson)!;
    expect(fitted.climb).toBeUndefined();
    expect(fitted.free).toBe(encodePath(free));
    expect(fitted.takes).toBe(12);
  });

  it("drops an instrument with a choice the lesson does not have", () => {
    expect(fitProgress(finished({ instrument: { c: [0, 9, 0], n: "Odd" } }), lesson)!.instrument).toBeUndefined();
  });
});
