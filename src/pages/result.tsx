/** The result page: shows whatever result is carried in the address. */
import "../styles/index.css";
import { Show } from "solid-js";
import { render } from "@solidjs/web";
import type { JSX } from "@solidjs/web";
import { activityUrl, findLesson, type FeelItLesson } from "../foundation/lesson";
import { decodeResult, readResultParam, type DecodeFailure, type ResultEnvelope } from "../foundation/result-link";
import { ScoreLines, TempoChart } from "../mechanics/feel-it/ResultParts";
import type { FeelItDetail } from "../mechanics/feel-it/summary";
import { leadInWords, verdictWords } from "../mechanics/feel-it/words";
import styles from "./result.module.css";

const FAILURE_WORDS: Record<DecodeFailure, string> = {
  missing: "This address does not contain a result. Open the full link the student submitted.",
  malformed: "This result link is incomplete or damaged. Ask the student to copy the link again.",
  checksum: "This result link has been changed since it was made, so it cannot be shown.",
};

const UNKNOWN_ACTIVITY = "This result is for an activity this site does not have.";

function Problem(props: { message: string }): JSX.Element {
  return (
    <main class="activity">
      <h1>Result not shown</h1>
      <p class="verdict fail">
        <span aria-hidden="true">✕ </span>
        {props.message}
      </p>
    </main>
  );
}

function whenWords(seconds: number): { local: string; utc: string } {
  const date = new Date(seconds * 1000);
  return {
    local: date.toLocaleString(undefined, { dateStyle: "full", timeStyle: "short" }),
    utc: `${date.toISOString().slice(0, 16).replace("T", " ")} UTC`,
  };
}

/** The lesson a result belongs to, if this site has it and the result is complete. */
function lessonFor(result: ResultEnvelope<FeelItDetail>): FeelItLesson | undefined {
  const lesson = findLesson(result.a);
  if (!lesson || lesson.mechanic !== "feel-it" || !result.d.best || !result.d.first) return undefined;
  return lesson;
}

function ResultPage(props: { result: ResultEnvelope<FeelItDetail>; lesson: FeelItLesson }): JSX.Element {
  const best = () => props.result.d.best;
  const first = () => props.result.d.first;
  const bpm = () => props.result.d.bpm;
  const made = () => whenWords(props.result.t);
  return (
    <main class="activity">
      <header class="activity-header">
        <p class="eyebrow">Result</p>
        <h1>{props.lesson.title}</h1>
        <p class={styles.studentName}>{props.result.w || "No name on this result"}</p>
      </header>

      <p class={["verdict", "large", { pass: best().p === 1, fail: best().p === 0 }]}>
        <span aria-hidden="true">{best().p ? "✓ " : "✕ "}</span>
        {verdictWords(best())}
      </p>

      <Show when={props.result.d.dbg}>
        <p class="notice">Test result: made in debug mode, where the settings can be changed.</p>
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

      <section class="panel">
        <h2>Best take</h2>
        <ScoreLines take={best()} targetBpm={bpm()} rules={props.lesson.scores} />
        <p class="hint">Tapped after {leadInWords(best().m)}.</p>
        <Show when={best().bars}>{(bars) => <TempoChart bars={bars()} targetBpm={bpm()} />}</Show>
      </section>

      <section class="panel">
        <h2>First completed take</h2>
        <p class={["verdict", { pass: first().p === 1, fail: first().p === 0 }]}>
          <span aria-hidden="true">{first().p ? "✓ " : "✕ "}</span>
          {verdictWords(first())}
        </p>
        <ScoreLines take={first()} targetBpm={bpm()} rules={props.lesson.scores} />
        <p class="hint">Tapped after {leadInWords(first().m)}.</p>
      </section>

      <p class="hint">
        The whole result is carried in this page's address and is stored nowhere else. It can show that a link
        was edited by accident, but it is not secure against deliberate changes. The name is whatever the student typed and is not
        checked. Lesson version {props.result.c}.
      </p>
      <p>
        <a href={activityUrl(props.lesson.id)}>Open this activity</a>
      </p>
    </main>
  );
}

const decoded = decodeResult<FeelItDetail>(readResultParam(location));
// Pasting another result link into this tab changes only the part after the #.
window.addEventListener("hashchange", () => location.reload());
const lesson = decoded.ok ? lessonFor(decoded.result) : undefined;

render(() => {
  if (!decoded.ok) return <Problem message={FAILURE_WORDS[decoded.reason]} />;
  if (!lesson) return <Problem message={UNKNOWN_ACTIVITY} />;
  return <ResultPage result={decoded.result} lesson={lesson} />;
}, document.getElementById("app")!);
