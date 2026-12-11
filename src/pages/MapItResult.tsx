/**
 * The result page for a "Map it" result. It shows the marks the student was
 * given on the first check, as the link holds them. It never marks the labels
 * again and never shows what the answer key accepts.
 */
import { For, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import { clockWords } from "../foundation/clock-words";
import { activityUrl } from "../foundation/lesson";
import type { ResultEnvelope } from "../foundation/result-link";
import { whenWords } from "../foundation/when-words";
import { verdictWords, type MapResult } from "../mechanics/map-it/result";
import styles from "./result.module.css";

export function MapItResult(props: { result: ResultEnvelope; read: MapResult }): JSX.Element {
  const made = () => whenWords(props.result.t);
  return (
    <main class="activity">
      <header class="activity-header">
        <p class="eyebrow">Result</p>
        <h1>{props.read.lesson.title}</h1>
        <p class={styles.studentName}>{props.result.w || "No name on this result"}</p>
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
          Made with an earlier version of this lesson. The marks below are the ones the student was given then.
        </p>
      </Show>

      <dl class="facts">
        <div>
          <dt>Mapped</dt>
          <dd>{props.read.piece}</dd>
        </div>
        <div>
          <dt>First check</dt>
          <dd>
            {props.read.firstRight} of {props.read.total} right
          </dd>
        </div>
        <div>
          <dt>Best check</dt>
          <dd>
            {props.read.best} of {props.read.total} right
          </dd>
        </div>
        <div>
          <dt>Checks</dt>
          <dd>{props.result.n}</dd>
        </div>
        <div>
          <dt>Made</dt>
          <dd>
            {made().local} <span class="hint">({made().utc})</span>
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

      <section class="panel">
        <h2>First check</h2>
        <table class={styles.sections}>
          <thead>
            <tr>
              <th scope="col">Section</th>
              <th scope="col">Label chosen</th>
              <th scope="col">Marked</th>
            </tr>
          </thead>
          <tbody>
            <For each={props.read.first}>
              {(line, index) => (
                <tr>
                  <th scope="row">
                    {index() + 1}
                    <Show when={line.startSec !== undefined}>
                      <span class="hint"> at {clockWords(line.startSec ?? 0)}</span>
                    </Show>
                  </th>
                  <td>{line.label}</td>
                  <td class="mark" data-mark={line.right ? "right" : "wrong"}>
                    <span aria-hidden="true">{line.right ? "✓ " : "✕ "}</span>
                    {line.right ? "Right" : "Not yet"}
                  </td>
                </tr>
              )}
            </For>
          </tbody>
        </table>
        <p class="hint">
          These are the labels the student chose before the first check, with the marks they were given. A student can
          check as often as they like, so the first check shows what they heard unaided.
        </p>
      </section>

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
