import { describe, expect, it } from "vitest";
import { readSpec, specFromLink, specToLink } from "../spec";
import {
  blankDraft,
  checkDraft,
  draftFromSpec,
  draftToBody,
  measureTempo,
  parseVideoId,
  problemOf,
  problemsOf,
  startFrom,
  summarizeTempo,
  type Draft,
} from "./draft";

const filled: Draft = {
  ...blankDraft(),
  video: "https://www.youtube.com/watch?v=vmDDOFXSgAs&t=10s",
  startSec: "20",
  stopSec: "31.5",
  targetBpm: "172",
  beatsPerBar: "5",
  title: "Take Five",
};

describe("finding the video in what was pasted", () => {
  it.each([
    "vmDDOFXSgAs",
    "  vmDDOFXSgAs  ",
    "https://www.youtube.com/watch?v=vmDDOFXSgAs",
    "https://www.youtube.com/watch?list=PL123&v=vmDDOFXSgAs&t=42s",
    "https://youtu.be/vmDDOFXSgAs?si=abc",
    "youtu.be/vmDDOFXSgAs",
    "https://m.youtube.com/watch?v=vmDDOFXSgAs",
    "https://music.youtube.com/watch?v=vmDDOFXSgAs",
    "https://www.youtube.com/embed/vmDDOFXSgAs",
    "https://www.youtube-nocookie.com/embed/vmDDOFXSgAs?rel=0",
    "https://www.youtube.com/shorts/vmDDOFXSgAs",
    "https://www.youtube.com/live/vmDDOFXSgAs?feature=share",
  ])("reads %s", (pasted) => {
    expect(parseVideoId(pasted)).toBe("vmDDOFXSgAs");
  });

  it.each(["", "take five", "https://vimeo.com/123456789", "https://www.youtube.com/watch?v=short", "https://www.youtube.com/"])(
    "finds none in %j",
    (pasted) => {
      expect(parseVideoId(pasted)).toBeUndefined();
    },
  );
});

describe("a draft", () => {
  it("becomes a lesson's settings", () => {
    const result = checkDraft(filled);
    expect(result).toMatchObject({
      ok: true,
      spec: {
        title: "Take Five",
        video: { id: "vmDDOFXSgAs", startSec: 20, stopSec: 31.5 },
        take: { targetBpm: 172, beatsPerBar: 5, bars: 4 },
      },
    });
  });

  it("uses the default intro when the intro is left empty, and one paragraph per line otherwise", () => {
    expect(draftToBody(filled)).not.toHaveProperty("intro");
    expect(draftToBody({ ...filled, intro: "Listen.\n\n  Then tap. \n" })).toMatchObject({ intro: ["Listen.", "Then tap."] });
  });

  it("round-trips through a lesson's settings", () => {
    const withIntro = { ...filled, intro: "Listen.\nThen tap.", passWithinPct: "7.5" };
    for (const draft of [filled, withIntro]) {
      const first = checkDraft(draft);
      if (!first.ok) throw new Error("the draft should pass");
      expect(checkDraft(draftFromSpec(first.spec))).toEqual(first);
    }
  });

  it("starts blank with only the missing things to fix", () => {
    expect(problemsOf(checkDraft(blankDraft())).map((problem) => problem.step)).toEqual(["words", "video", "clip", "tempo"]);
  });

  it("keeps a number it cannot read, so the check can name it", () => {
    expect(problemsOf(checkDraft({ ...filled, targetBpm: "fast" }))).toEqual([
      { step: "tempo", words: "The target tempo must be a number." },
    ]);
  });
});

describe("a problem in a teacher's words", () => {
  it("names the setting as the screen does, on the step that sets it", () => {
    expect(problemOf({ field: "take.targetBpm", message: "must be between 40 and 220" })).toEqual({
      step: "tempo",
      words: "The target tempo must be between 40 and 220.",
    });
  });

  it("has no JSON names in it", () => {
    const all = [
      ...problemsOf(checkDraft({ ...filled, stopSec: "22" })),
      ...problemsOf(checkDraft({ ...filled, beatsPerBar: "16", bars: "8" })),
      ...problemsOf(checkDraft({ ...filled, steadyUnderPct: "20" })),
      ...problemsOf(checkDraft({ ...filled, video: "nonsense" })),
      ...problemsOf(checkDraft({ ...filled, video: "" })),
    ].map((problem) => problem.words);
    expect(all).toEqual([
      "The stop time must be at least 4 seconds after the start time.",
      "Bars tapped alone times beats in a bar must be at most 48 taps, and is 128.",
      "The Wobbly limit must be more than the Steady limit.",
      "The video is not a YouTube link.",
      "The video is not chosen yet.",
    ]);
  });

  it("still says something about a setting it has no name for", () => {
    const result = readSpec({ mechanic: "feel-it", title: "x", colour: 1, video: { id: "vmDDOFXSgAs", stopSec: 9 }, take: { targetBpm: 100 } });
    expect(problemsOf(result)).toEqual([{ step: "words", words: "colour is not a setting of this lesson format." }]);
  });
});

describe("measuring a tempo from tapping along", () => {
  const taps = (gaps: number[]) => gaps.reduce<number[]>((times, gap) => [...times, times[times.length - 1]! + gap], [1000]);

  it("reads the tempo from the gaps between taps", () => {
    expect(measureTempo(taps([500, 500, 500, 500, 500]))).toBeCloseTo(120);
  });

  it("leaves out a missed beat and a doubled tap", () => {
    expect(measureTempo(taps([500, 500, 1000, 500, 250, 500, 500]))).toBeCloseTo(120);
  });

  it("gives nothing from too few taps", () => {
    expect(measureTempo([])).toBeUndefined();
    expect(measureTempo(taps([500, 500, 500]))).toBeUndefined();
  });

  it("gives the average and the spread of several readings", () => {
    expect(summarizeTempo([120.44, 122.61, 121.2])).toEqual({ bpm: 121.4, lowest: 120.4, highest: 122.6, readings: 3 });
    expect(summarizeTempo([])).toBeUndefined();
  });
});

describe("where the builder starts", () => {
  const first = checkDraft(filled);
  if (!first.ok) throw new Error("the draft should pass");
  const encoded = specToLink(first.spec);
  const linked = specFromLink(encoded);
  const none = specFromLink(null);

  it("starts blank with nothing in the address or the browser", () => {
    expect(startFrom(none, null, undefined)).toEqual({ draft: blankDraft(), unreadable: false });
  });

  it("opens the lesson in the address", () => {
    expect(startFrom(linked, encoded, undefined)).toEqual({ draft: draftFromSpec(first.spec), from: encoded, unreadable: false });
  });

  it("carries on with unfinished work after a reload", () => {
    const edited = { ...draftFromSpec(first.spec), title: "Take Six" };
    expect(startFrom(linked, encoded, { draft: edited, from: encoded }).draft.title).toBe("Take Six");
    expect(startFrom(none, null, { draft: edited }).draft.title).toBe("Take Six");
  });

  it("opens the lesson in the address over work started from somewhere else", () => {
    const other = { draft: { ...blankDraft(), title: "Something else" }, from: "1.other" };
    expect(startFrom(linked, encoded, other).draft.title).toBe("Take Five");
  });

  it("does not open work that belongs to a link when the address has none", () => {
    const linkedWork = { draft: { ...blankDraft(), title: "From a link" }, from: encoded };
    expect(startFrom(none, null, linkedWork)).toEqual({ draft: blankDraft(), unreadable: false });
  });

  it("says when the address holds a lesson it cannot read", () => {
    expect(startFrom(specFromLink("1.garbage"), "1.garbage", undefined)).toEqual({ draft: blankDraft(), unreadable: true });
  });

  it("repairs whatever was left in the browser", () => {
    expect(startFrom(none, null, "nonsense").draft).toEqual(blankDraft());
    expect(startFrom(none, null, { draft: { title: "Kept", bars: 7, extra: "x" } }).draft).toEqual({ ...blankDraft(), title: "Kept" });
  });
});
