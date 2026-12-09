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
  startSec: "0:20",
  stopSec: "0:31.5",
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

describe("clip times in a draft", () => {
  const times = (draft: Draft) => {
    const result = checkDraft(draft);
    return result.ok ? [result.spec.video.startSec, result.spec.video.stopSec] : problemsOf(result);
  };

  it("are written as minutes and seconds, and worked out in seconds for the lesson", () => {
    expect(times({ ...filled, startSec: "1:05", stopSec: "1:20.5" })).toEqual([65, 80.5]);
    expect(times({ ...filled, startSec: "0:00", stopSec: "1:02:03" })).toEqual([0, 3723]);
  });

  it("still take a bare number as seconds", () => {
    expect(times({ ...filled, startSec: "65", stopSec: "80.5" })).toEqual([65, 80.5]);
  });

  it("are shown as minutes and seconds when a lesson is opened", () => {
    const opened = checkDraft({ ...filled, startSec: "1:05", stopSec: "1:20.5" });
    if (!opened.ok) throw new Error("the draft should pass");
    expect(draftFromSpec(opened.spec)).toMatchObject({ startSec: "1:05", stopSec: "1:20.5" });
    expect(blankDraft().startSec).toBe("0:00");
  });

  it.each(["1:75", "one minute", "1:2:3:4", "-0:05", "1.5:00", ":30"])("name %j as not a time, with no word about seconds as a number", (written) => {
    expect(times({ ...filled, stopSec: written })).toEqual([
      { step: "clip", words: "The stop time must be a time in minutes and seconds, such as 1:05." },
    ]);
  });

  it("say when a time is past the longest video", () => {
    expect(times({ ...filled, stopSec: "13:00:00" })).toEqual([
      { step: "clip", words: "The stop time is past the longest video this site can use." },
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
      ...problemsOf(checkDraft({ ...filled, stopSec: "0:22" })),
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
  const nothing = { fresh: undefined, linked: undefined };
  const freshWork = { draft: { ...blankDraft(), title: "Started from nothing" } };

  it("starts blank with nothing in the address or the browser", () => {
    expect(startFrom(none, null, nothing)).toEqual({ draft: blankDraft(), unreadable: false });
  });

  it("opens the lesson in the address", () => {
    expect(startFrom(linked, encoded, nothing)).toEqual({
      draft: draftFromSpec(first.spec),
      from: encoded,
      opened: first.spec,
      unreadable: false,
    });
  });

  it("carries on with unfinished work after a reload", () => {
    const edited = { ...draftFromSpec(first.spec), title: "Take Six" };
    expect(startFrom(linked, encoded, { fresh: undefined, linked: { draft: edited, from: encoded } }).draft.title).toBe("Take Six");
    expect(startFrom(none, null, { fresh: freshWork, linked: undefined }).draft.title).toBe("Started from nothing");
  });

  it("opens the lesson in the address over work from another link, and leaves fresh work alone", () => {
    const other = { draft: { ...blankDraft(), title: "Something else" }, from: "1.other" };
    expect(startFrom(linked, encoded, { fresh: freshWork, linked: other }).draft.title).toBe("Take Five");
  });

  it("does not open work that belongs to a link when the address has none", () => {
    const linkedWork = { draft: { ...blankDraft(), title: "From a link" }, from: encoded };
    expect(startFrom(none, null, { fresh: undefined, linked: linkedWork })).toEqual({ draft: blankDraft(), unreadable: false });
  });

  it("says when the address holds something that is not a lesson, and keeps fresh work", () => {
    expect(startFrom(specFromLink("1.garbage"), "1.garbage", nothing)).toEqual({ draft: blankDraft(), unreadable: true });
    expect(startFrom(specFromLink("1.garbage"), "1.garbage", { fresh: freshWork, linked: undefined }).draft.title).toBe(
      "Started from nothing",
    );
  });

  it("fills in what it can read from a lesson that fails its checks, and names what failed", () => {
    const json = JSON.stringify({
      version: 1,
      mechanic: "feel-it",
      title: "Take Five",
      intro: ["Listen.", "Tap."],
      video: { id: "vmDDOFXSgAs", stopSec: 12 },
      take: { targetBpm: 900, beatsPerBar: 5, swing: true },
    });
    const start = startFrom(specFromLink(json, { plainJson: true }), json, nothing);
    expect(start.draft).toMatchObject({ title: "Take Five", intro: "Listen.\nTap.", video: "vmDDOFXSgAs", stopSec: "0:12", targetBpm: "900", beatsPerBar: "5" });
    expect(start.linkErrors?.map((error) => error.field)).toEqual(["take.swing", "take.targetBpm"]);
    expect(start.from).toBe(json);
    expect(start.opened).toBeUndefined();
  });

  it("keeps an intro that was given as one piece of text, not a list", () => {
    const json = JSON.stringify({ version: 1, mechanic: "feel-it", title: "x", intro: "Listen first.", video: { id: "vmDDOFXSgAs", stopSec: 9 }, take: { targetBpm: 100 } });
    const start = startFrom(specFromLink(json, { plainJson: true }), json, nothing);
    expect(start.draft.intro).toBe("Listen first.");
    expect(checkDraft(start.draft)).toMatchObject({ ok: true, spec: { intro: ["Listen first."] } });
  });

  it("repairs whatever was left in the browser", () => {
    expect(startFrom(none, null, { fresh: "nonsense", linked: 7 }).draft).toEqual(blankDraft());
    expect(startFrom(none, null, { fresh: { draft: { title: "Kept", bars: 7, extra: "x" } }, linked: undefined }).draft).toEqual({
      ...blankDraft(),
      title: "Kept",
    });
  });
});
