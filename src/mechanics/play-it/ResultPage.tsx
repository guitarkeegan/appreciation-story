/**
 * The result page for an "Orchestra night" result: the instrument the
 * student built, how the climb went, and both takes replayed with the same
 * players the student heard.
 */
import { For, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import { activityUrl } from "../../foundation/lesson";
import type { ResultEnvelope } from "../../foundation/result-link";
import { createToneEngine, type ToneEngine } from "../../foundation/tone";
import { whenWords } from "../../foundation/when-words";
import { lineOf } from "./path";
import { Playback } from "./Playback";
import { verdictWords, type PlayResult, type ResultPart } from "./result";

function partHeading(part: ResultPart): string {
  return part.kind === "free" ? "Their answer: the free take" : "The climb";
}

export function PlayItResult(props: { result: ResultEnvelope; read: PlayResult }): JSX.Element {
  // One sound system for the page, so starting one playback stops the other.
  let made: ToneEngine | undefined;
  const engine = () => (made ??= createToneEngine(props.read.lesson.sound));
  const when = () => whenWords(props.result.t);
  return (
    <main class="activity">
      <header class="activity-header">
        <p class="eyebrow">Result</p>
        <h1>{props.read.lesson.title}</h1>
        <p class="student-name">{props.result.w || "No name on this result"}</p>
      </header>

      <p class={["verdict", "large", { pass: props.read.complete, fail: !props.read.complete }]}>
        <span aria-hidden="true">{props.read.complete ? "✓ " : "✕ "}</span>
        {verdictWords(props.read)}
      </p>

      <Show when={props.read.test}>
        <p class="notice">Test result: made in debug mode.</p>
      </Show>
      <Show when={props.read.earlier}>
        <p class="notice">
          Made with an earlier version of this lesson. The student's lines are as they played them. The players around
          them are made from the lesson as it is now, so they may differ from the ones the student heard.
        </p>
      </Show>

      <dl class="facts">
        <div>
          <dt>Instrument</dt>
          <dd>
            {props.read.instrument.n || "No name"}
            <Show when={props.read.instrumentWords}>
              {" "}
              <span class="hint">({props.read.instrumentWords})</span>
            </Show>
          </dd>
        </div>
        <div>
          <dt>Climb takes</dt>
          <dd>{props.read.takes} started, counting ruined ones</dd>
        </div>
        <div>
          <dt>Climb ended</dt>
          <dd>{props.read.short ? "A little short of the top" : "At the top"}</dd>
        </div>
        <div>
          <dt>Made</dt>
          <dd>
            {when().local} <span class="hint">({when().utc})</span>
          </dd>
        </div>
        <div>
          <dt>Assignment code</dt>
          <dd class="code">{props.read.code}</dd>
        </div>
        <div>
          <dt>Attempt code</dt>
          <dd>{props.result.k}</dd>
        </div>
      </dl>

      <For each={props.read.parts}>
        {(part) => (
          <section class="panel">
            <h2>{partHeading(part)}</h2>
            <Playback
              lesson={props.read.lesson}
              shape={props.read.shape}
              kind={part.kind}
              line={lineOf(part.path)}
              instrument={part.instrument}
              looseness={props.read.looseness}
              seed={props.read.seed}
              engine={engine()}
              label={partHeading(part)}
              whose="the student's"
            />
          </section>
        )}
      </For>
      <p class="hint">
        Press Play to hear a take with the players the student heard. The players are made in the browser from the
        result's seed, {props.read.seed}, and its looseness, {Math.round(props.read.looseness * 100)}%. Headphones place
        them around you.
      </p>

      <p class="hint">
        The whole result is carried in this page's address and is stored nowhere else. It can show that a link was
        edited by accident, but it is not secure against deliberate changes. The name is whatever the student typed and
        is not checked. Lesson version {props.result.c}.
      </p>
      <p>
        <a href={activityUrl(props.read.lesson.id)}>Open this activity</a>
      </p>
    </main>
  );
}
