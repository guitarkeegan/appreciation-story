/** The student page for a teacher-made lesson. The lesson is in the address. */
import "../styles/index.css";
import { render } from "@solidjs/web";
import type { JSX } from "@solidjs/web";
import { readLessonParam } from "../foundation/lesson-link";
import { siteRoot, TEACHER_MADE_LINE } from "../foundation/site";
import { FeelIt } from "../mechanics/feel-it/FeelIt";
import { specFromLink, specToLesson, type LinkedSpec } from "../mechanics/feel-it/spec";

type Failure = Extract<LinkedSpec, { ok: false }>["reason"];

const FAILURE_WORDS: Record<Failure, string> = {
  missing: "This address does not contain a lesson. Open the full link your teacher gave you.",
  malformed: "This lesson link is incomplete or damaged. Ask your teacher for the link again.",
  version: "This lesson link was made for a version of the site that this one cannot read.",
  invalid: "This lesson link has settings that cannot be played. Ask your teacher for the link again.",
};

function Problem(props: { message: string }): JSX.Element {
  return (
    <main class="activity">
      <h1>Lesson not shown</h1>
      <p class="verdict fail">
        <span aria-hidden="true">✕ </span>
        {props.message}
      </p>
    </main>
  );
}

const linked = specFromLink(readLessonParam(location));
// Pasting another lesson link into this tab changes only the part after the #.
window.addEventListener("hashchange", () => location.reload());

render(() => {
  if (!linked.ok) return <Problem message={FAILURE_WORDS[linked.reason]} />;
  const lesson = specToLesson(linked.spec);
  document.title = lesson.title;
  return FeelIt(lesson, { debug: false, siteRoot: siteRoot(), notice: TEACHER_MADE_LINE });
}, document.getElementById("app")!);
