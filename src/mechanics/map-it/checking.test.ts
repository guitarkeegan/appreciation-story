import { describe, expect, it } from "vitest";
import { allLessons, type MapItLesson, type MapSection } from "../../foundation/lesson";
import {
  checkSections,
  choose,
  firstRight,
  fitsPiece,
  keyProblems,
  labelsFor,
  newProgress,
  recordCheck,
  sectionAt,
  sectionsOf,
  unlabelled,
} from "./checking";

const sections: MapSection[] = [
  { startSec: 0, endSec: 10, accept: ["intro"] },
  { startSec: 10, endSec: 30, accept: ["verse"] },
  // A gap from 30 to 35.
  { startSec: 35, endSec: 60, accept: ["chorus", "outro"] },
];

const labelled = (...choices: (string | null)[]) =>
  choices.reduce((progress, choice, index) => choose(progress, index, choice), newProgress("ABC234", 3));

describe("checkSections", () => {
  it("marks each section right or wrong and counts the right ones", () => {
    expect(checkSections(sections, ["intro", "chorus", "chorus"])).toEqual({
      marks: [true, false, true],
      right: 2,
      total: 3,
    });
  });

  it("accepts any of a section's accepted labels", () => {
    expect(checkSections(sections, ["intro", "verse", "outro"]).right).toBe(3);
  });

  it("lets one label be right for more than one section", () => {
    const twoVerses: MapSection[] = [sections[1]!, { startSec: 30, endSec: 50, accept: ["verse"] }];
    expect(checkSections(twoVerses, ["verse", "verse"]).right).toBe(2);
  });

  it("marks an unlabelled section wrong", () => {
    expect(checkSections(sections, ["intro", null, "chorus"]).marks).toEqual([true, false, true]);
  });
});

describe("recordCheck", () => {
  it("does nothing until every section has a label", () => {
    const progress = labelled("intro", null, "chorus");
    expect(unlabelled(progress.choices)).toBe(1);
    expect(recordCheck(progress, sections, 100, 1)).toBe(progress);
  });

  it("keeps the first check as it was, and the best count", () => {
    let progress = recordCheck(labelled("intro", "chorus", "verse"), sections, 100, 1);
    expect(progress.checks).toBe(1);
    expect(firstRight(progress)).toBe(1);
    expect(progress.complete).toBe(false);

    progress = recordCheck(choose(progress, 1, "verse"), sections, 200, 1);
    progress = recordCheck(choose(progress, 0, "outro"), sections, 300, 1);
    expect(progress.checks).toBe(3);
    expect(progress.best).toBe(2);
    expect(progress.last).toBe(1);
    expect(progress.marks).toEqual([false, true, false]);
    expect(progress.first).toEqual({ choices: ["intro", "chorus", "verse"], marks: [true, false, false] });
    expect(progress.t).toBe(300);
  });

  it("completes the piece when every section is right, and then locks it", () => {
    const done = recordCheck(labelled("intro", "verse", "chorus"), sections, 100, 1);
    expect(done.complete).toBe(true);
    expect(choose(done, 0, "verse")).toBe(done);
    expect(recordCheck(done, sections, 200, 1)).toBe(done);
  });
});

describe("a corrected answer key", () => {
  it("leaves the first check under the version it was made with", () => {
    const first = recordCheck(labelled("intro", "chorus", "verse"), sections, 100, 1);
    const later = recordCheck(choose(first, 1, "verse"), sections, 200, 2);
    expect(later.version).toBe(1);
    expect(later.checks).toBe(2);
  });
});

describe("choose", () => {
  it("leaves the count of the last check alone", () => {
    const checked = recordCheck(labelled("intro", "verse", "verse"), sections, 100, 1);
    expect(checked.last).toBe(2);
    expect(choose(checked, 0, "verse").last).toBe(2);
  });

  it("removes the mark of the section whose label changed, and no other", () => {
    const checked = recordCheck(labelled("intro", "chorus", "verse"), sections, 100, 1);
    expect(choose(checked, 1, "verse").marks).toEqual([true, null, false]);
  });

  it("keeps the mark when the same label is chosen again", () => {
    const checked = recordCheck(labelled("intro", "chorus", "verse"), sections, 100, 1);
    expect(choose(checked, 0, "intro")).toBe(checked);
  });
});

describe("fitsPiece", () => {
  it("rejects progress kept for a key with a different number of sections", () => {
    expect(fitsPiece(newProgress("ABC234", 3), 3)).toBe(true);
    expect(fitsPiece(newProgress("ABC234", 3), 4)).toBe(false);
    expect(fitsPiece(undefined, 3)).toBe(false);
  });
});

describe("sectionAt", () => {
  it("finds the section playing at a time", () => {
    expect(sectionAt(sections, 0)).toBe(0);
    expect(sectionAt(sections, 9.9)).toBe(0);
    expect(sectionAt(sections, 10)).toBe(1);
    expect(sectionAt(sections, 59)).toBe(2);
  });

  it("finds nothing in a gap or past the last section", () => {
    expect(sectionAt(sections, 32)).toBeUndefined();
    expect(sectionAt(sections, 60)).toBeUndefined();
  });
});

describe("keyProblems", () => {
  const lesson = (items: MapSection[]): MapItLesson => ({
    id: "test/map",
    mechanic: "map-it",
    contentVersion: 1,
    title: "Test",
    intro: [],
    pickPrompt: "Pick",
    labels: [
      { id: "intro", name: "Intro", definition: "" },
      { id: "verse", name: "Verse", definition: "" },
    ],
    pieces: [
      {
        id: "one",
        title: "One",
        source: { kind: "video", id: "x" },
        labels: [{ id: "chorus", name: "Chorus", definition: "" }],
        layers: [{ kind: "sections", items }],
      },
    ],
  });

  it("finds nothing wrong with a key that has a gap and a piece's own label", () => {
    expect(keyProblems(lesson(sections.map((section) => ({ ...section, accept: [section.accept[0]!] }))))).toEqual([]);
  });

  it("offers the lesson's labels, then the piece's own", () => {
    const made = lesson(sections);
    expect(labelsFor(made, made.pieces[0]!).map((label) => label.id)).toEqual(["intro", "verse", "chorus"]);
  });

  it("reports overlap, a label that does not exist, and a section with no length", () => {
    const problems = keyProblems(
      lesson([
        { startSec: 0, endSec: 10, accept: ["intro"] },
        { startSec: 8, endSec: 20, accept: ["refrain"] },
        { startSec: 20, endSec: 20, accept: [] },
      ]),
    );
    expect(problems).toEqual([
      "one, section 2: starts before section 1 ends.",
      'one, section 2: accepts "refrain", which is not a label.',
      "one, section 3: ends before it starts.",
      "one, section 3: accepts no label.",
    ]);
  });
});

describe("the lessons built into the site", () => {
  const maps = allLessons().filter((lesson): lesson is MapItLesson => lesson.mechanic === "map-it");

  it("include at least one map", () => {
    expect(maps.length).toBeGreaterThan(0);
  });

  it.each(maps.map((lesson) => [lesson.id, lesson] as const))("%s has sound answer keys", (_id, lesson) => {
    expect(keyProblems(lesson)).toEqual([]);
    for (const piece of lesson.pieces) expect(sectionsOf(piece).length).toBeGreaterThan(0);
  });
});
