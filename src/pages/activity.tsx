/** Entry for every activity address. The lesson is named by the page's own path. */
import "../styles/index.css";
import { render } from "@solidjs/web";
import { findLesson } from "../foundation/lesson";
import { siteRoot } from "../foundation/site";
import { loadScreen } from "../mechanics/registry";
import { addHomeLink } from "./home-link";
import { LoadProblem } from "./Problem";

const base = import.meta.env.BASE_URL;
const params = new URLSearchParams(location.search);
const root = document.getElementById("app")!;

function lessonIdFromPath(): string {
  return location.pathname.slice(base.length).replace(/\/(index\.html)?$/, "");
}

const lesson = findLesson(lessonIdFromPath());
const debug = params.has("debug");

if (!lesson) {
  root.innerHTML = `<main class="activity"><h1>Activity not found</h1><p><a href="${base}">Back to the activities</a></p></main>`;
} else {
  document.title = lesson.title;
  addHomeLink();
  const options = { mode: debug ? "debug" : "student", siteRoot: siteRoot() } as const;
  void loadScreen(lesson, options).then(
    (screen) => render(screen, root),
    () => render(LoadProblem, root),
  );
}
