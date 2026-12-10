/** Entry for every activity address. The lesson is named by the page's own path. */
import "../styles/index.css";
import { render } from "@solidjs/web";
import { findLesson, type FeelItLesson } from "../foundation/lesson";
import { siteRoot } from "../foundation/site";
import { FeelIt } from "../mechanics/feel-it/FeelIt";
import { MapIt } from "../mechanics/map-it/MapIt";

const base = import.meta.env.BASE_URL;
const params = new URLSearchParams(location.search);
const root = document.getElementById("app")!;

function lessonIdFromPath(): string {
  return location.pathname.slice(base.length).replace(/\/(index\.html)?$/, "");
}

/**
 * Debug mode lets the instructor tune a "Feel it" lesson's settings by
 * playing, with no rebuild: add "?debug" and any of these to the address.
 */
function withOverrides(lesson: FeelItLesson): FeelItLesson {
  const copy = structuredClone(lesson);
  const number = (name: string): number | undefined => {
    const value = Number(params.get(name));
    return params.has(name) && Number.isFinite(value) && value > 0 ? value : undefined;
  };
  copy.take.targetBpm = number("bpm") ?? copy.take.targetBpm;
  copy.take.bars = number("bars") ?? copy.take.bars;
  copy.take.beatsPerBar = number("beats") ?? copy.take.beatsPerBar;
  copy.video.cueSec = number("cue") ?? copy.video.cueSec;
  copy.video.stopSec = number("stop") ?? copy.video.stopSec;
  copy.video.fadeMs = number("fade") ?? copy.video.fadeMs;
  copy.scores.tempo.passWithinPct = number("pass") ?? copy.scores.tempo.passWithinPct;
  const [steady, wobbly] = copy.scores.steadiness.bands;
  if (steady) steady.underPct = number("steady") ?? steady.underPct;
  if (wobbly) wobbly.underPct = number("wobbly") ?? wobbly.underPct;
  return copy;
}

const lesson = findLesson(lessonIdFromPath());
const debug = params.has("debug");

if (!lesson) {
  root.innerHTML = `<main class="activity"><h1>Activity not found</h1><p><a href="${base}">Back to the activities</a></p></main>`;
} else {
  document.title = lesson.title;
  const options = { mode: debug ? "debug" : "student", siteRoot: siteRoot() } as const;
  render(
    () =>
      lesson.mechanic === "map-it" ? MapIt(lesson, options) : FeelIt(debug ? withOverrides(lesson) : lesson, options),
    root,
  );
}
