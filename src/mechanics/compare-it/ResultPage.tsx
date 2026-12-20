/**
 * The result page for a "Compare it" result. It shows what the student was
 * told at the first check of each round, as the link holds it. It never marks
 * the mix again and never shows the target.
 */
import { For, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import { activityUrl } from "../../foundation/lesson";
import type { ResultEnvelope } from "../../foundation/result-link";
import { whenWords } from "../../foundation/when-words";
import { offWords, verdictWords, type CompareResult } from "./result";
import styles from "./ResultPage.module.css";

export function CompareItResult(props: { result: ResultEnvelope; read: CompareResult }): JSX.Element {
  const made = () => whenWords(props.result.t);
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
          Made with an earlier version of this lesson. The marks below are the ones the student was given then.
        </p>
      </Show>

      <dl class="facts">
        <div>
          <dt>Rounds matched</dt>
          <dd>
            {props.read.matched} of {props.read.total}
          </dd>
        </div>
        <div>
          <dt>First checks</dt>
          <dd>
            {props.read.firstRight} of {props.read.firstOf} faders right
          </dd>
        </div>
        <div>
          <dt>Checks</dt>
          <dd>{props.read.checks}</dd>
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

      <For each={props.read.rounds}>
        {(round, index) => (
          <section class="panel">
            <h2>
              Round {index() + 1}: {round.matched ? "matched" : "not matched yet"}
            </h2>
            <table class={styles.tracks}>
              <thead>
                <tr>
                  <th scope="col">Track</th>
                  <th scope="col">At the first check</th>
                  <th scope="col">Marked</th>
                </tr>
              </thead>
              <tbody>
                <For each={round.first}>
                  {(line) => (
                    <tr>
                      <th scope="row">{line.track}</th>
                      <td>{offWords(line)}</td>
                      <Show when={!line.locked} fallback={<td class="hint">Locked: not the student's to move</td>}>
                        <td class="mark" data-mark={line.right ? "right" : "wrong"}>
                          <span aria-hidden="true">{line.right ? "✓ " : "✕ "}</span>
                          {line.right ? "Right" : "Not yet"}
                        </td>
                      </Show>
                    </tr>
                  )}
                </For>
              </tbody>
            </table>
            <p class="hint">Checks in this round: {round.checks}</p>
          </section>
        )}
      </For>

      <p class="hint">
        Only the faders the student could move are counted. Each track is measured against the others, so a mix that is
        only louder or quieter than the target counts as a match. The first check of a round shows what the student
        heard unaided: a student can check as often as they like, and a check says which tracks are right but not which
        way to move the others.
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
