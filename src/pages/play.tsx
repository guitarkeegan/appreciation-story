/** The student page for a teacher-made lesson. The lesson is in the address. */
import "../styles/index.css";
import { render } from "@solidjs/web";
import { readLessonParam } from "../foundation/lesson-link";
import { siteRoot, TEACHER_MADE_LINE } from "../foundation/site";
import { FeelIt } from "../mechanics/feel-it/FeelIt";
import { minimalSpec, specFromLink, specToLesson, type LinkedSpec } from "../mechanics/feel-it/spec";
import { Problem } from "./Problem";

type Failure = Extract<LinkedSpec, { ok: false }>["reason"];

const FAILURE_WORDS: Record<Failure, string> = {
  missing: "This address does not contain a lesson. Open the full link your teacher gave you.",
  malformed: "This lesson link is incomplete or damaged. Ask your teacher for the link again.",
  version: "This lesson link was made for a version of the site that this one cannot read.",
  invalid: "This lesson link has settings that cannot be played. Ask your teacher for the link again.",
};

const linked = specFromLink(readLessonParam(location));
// Pasting another lesson link into this tab changes only the part after the #.
window.addEventListener("hashchange", () => location.reload());

if (linked.ok) document.title = linked.spec.title;

render(() => {
  if (!linked.ok) return <Problem heading="Lesson not shown" message={FAILURE_WORDS[linked.reason]} />;
  const lesson = specToLesson(linked.spec);
  return FeelIt(lesson, {
    mode: "student",
    siteRoot: siteRoot(),
    notice: TEACHER_MADE_LINE,
    settings: minimalSpec(linked.spec),
  });
}, document.getElementById("app")!);
