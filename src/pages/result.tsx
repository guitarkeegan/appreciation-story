/** The result page: shows whatever result is carried in the address. */
import "../styles/index.css";
import { Show } from "solid-js";
import { render } from "@solidjs/web";
import type { JSX } from "@solidjs/web";
import { activityUrl } from "../foundation/lesson";
import { playUrl } from "../foundation/lesson-link";
import { decodeResult, readResultParam, type DecodeFailure, type ResultEnvelope } from "../foundation/result-link";
import { siteRoot, TEACHER_MADE_LINE } from "../foundation/site";
import { lessonOfResult, type ResultLesson } from "../mechanics/feel-it/result-lesson";
import { ScoreLines, TempoChart } from "../mechanics/feel-it/ResultParts";
import type { FeelItDetail } from "../mechanics/feel-it/summary";
import { clipWords, leadInWords, verdictWords } from "../mechanics/feel-it/words";
import { Problem } from "./Problem";
import styles from "./result.module.css";

const FAILURE_WORDS: Record<DecodeFailure, string> = {
  missing: "This address does not contain a result. Open the full link the student submitted.",
  malformed: "This result link is incomplete or damaged. Ask the student to copy the link again.",
  checksum: "This result link has been changed since it was made, so it cannot be shown.",
};

const UNKNOWN_ACTIVITY = "This result is for an activity this site does not have, or its lesson cannot be read.";

function whenWords(seconds: number): { local: string; utc: string } {
  const date = new Date(seconds * 1000);
  return {
    local: date.toLocaleString(undefined, { dateStyle: "full", timeStyle: "short" }),
    utc: `${date.toISOString().slice(0, 16).replace("T", " ")} UTC`,
  };
}

function ResultPage(props: { result: ResultEnvelope<FeelItDetail>; from: ResultLesson }): JSX.Element {
  const lesson = () => props.from.lesson;
  const best = () => props.result.d.best;
  const first = () => props.result.d.first;
  // A teacher-made result is shown by the settings its code is worked out
  // from. A built-in one keeps what the take recorded, which debug mode can change.
  const bpm = () => (props.from.link ? lesson().take.targetBpm : props.result.d.bpm);
  const beatsPerBar = () => (props.from.link ? lesson().take.beatsPerBar : props.result.d.bb);
  // Debug mode overrides a built-in lesson's settings, so its code would not describe the take.
  const settingsKnown = () => !props.result.d.dbg || Boolean(props.from.link);
  const made = () => whenWords(props.result.t);
  return (
    <main class="activity">
      <header class="activity-header">
        <p class="eyebrow">Result</p>
        <h1>{lesson().title}</h1>
        <p class={styles.studentName}>{props.result.w || "No name on this result"}</p>
        <Show when={props.from.link}>
          <p class="hint">{TEACHER_MADE_LINE}</p>
        </Show>
      </header>

      <p class={["verdict", "large", { pass: best().p === 1, fail: best().p === 0 }]}>
        <span aria-hidden="true">{best().p ? "✓ " : "✕ "}</span>
        {verdictWords(best())}
      </p>

      <Show when={props.result.d.dbg}>
        <p class="notice">Test result: made in debug mode, or by a teacher trying out a lesson in the builder.</p>
      </Show>

      <dl class="facts">
        <div>
          <dt>Made</dt>
          <dd>
            {made().local} <span class="hint">({made().utc})</span>
          </dd>
        </div>
        <div>
          <dt>Takes started</dt>
          <dd>{props.result.n}</dd>
        </div>
        <div>
          <dt>Attempt code</dt>
          <dd>{props.result.k}</dd>
        </div>
      </dl>

      <section class="panel" hidden={!settingsKnown()}>
        <h2>The assignment</h2>
        <dl class="facts">
          <div>
            <dt>Assignment code</dt>
            <dd class={styles.code}>{props.from.code}</dd>
          </div>
          <div>
            <dt>Target tempo</dt>
            <dd>
              {bpm()} beats per minute, {lesson().take.bars} bars of {beatsPerBar()}
            </dd>
          </div>
          <div>
            <dt>Clip</dt>
            <dd>{clipWords(lesson().video)} of the video</dd>
          </div>
        </dl>
        <p class="hint">
          The assignment code is worked out from the lesson's settings. A result from a lesson with any setting
          changed shows a different code.
        </p>
      </section>

      <section class="panel">
        <h2>Best take</h2>
        <ScoreLines take={best()} targetBpm={bpm()} rules={lesson().scores} />
        <p class="hint">Tapped after {leadInWords(best().m)}.</p>
        <Show when={best().bars}>{(bars) => <TempoChart bars={bars()} targetBpm={bpm()} />}</Show>
      </section>

      <section class="panel">
        <h2>First completed take</h2>
        <p class={["verdict", { pass: first().p === 1, fail: first().p === 0 }]}>
          <span aria-hidden="true">{first().p ? "✓ " : "✕ "}</span>
          {verdictWords(first())}
        </p>
        <ScoreLines take={first()} targetBpm={bpm()} rules={lesson().scores} />
        <p class="hint">Tapped after {leadInWords(first().m)}.</p>
      </section>

      <p class="hint">
        The whole result is carried in this page's address and is stored nowhere else. It can show that a link
        was edited by accident, but it is not secure against deliberate changes. The name is whatever the student typed and is not
        checked. Lesson version {props.result.c}.
      </p>
      <p>
        <a href={props.from.link ? playUrl(props.from.link, siteRoot()) : activityUrl(lesson().id)}>
          Open this activity
        </a>
      </p>
    </main>
  );
}

const decoded = decodeResult<FeelItDetail>(readResultParam(location));
// Pasting another result link into this tab changes only the part after the #.
window.addEventListener("hashchange", () => location.reload());
const from = decoded.ok ? lessonOfResult(decoded.result) : undefined;

render(() => {
  if (!decoded.ok) return <Problem heading="Result not shown" message={FAILURE_WORDS[decoded.reason]} />;
  if (!from) return <Problem heading="Result not shown" message={UNKNOWN_ACTIVITY} />;
  return <ResultPage result={decoded.result} from={from} />;
}, document.getElementById("app")!);
