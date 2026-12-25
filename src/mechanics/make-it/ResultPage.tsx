/**
 * The result page for a tape loop. It shows what the student was told at the
 * first check and the latest, as the link holds them, and plays the loop as
 * the student left it. It never judges the loop again.
 */
import { createSignal, For, onSettled, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import { RecordingCredit } from "../../components/RecordingCredit";
import { audioContext, unlockAudio } from "../../foundation/audio";
import { activityUrl } from "../../foundation/lesson";
import type { ResultEnvelope } from "../../foundation/result-link";
import type { StemCredit } from "../../foundation/stems";
import { createTapeDeck, type TapeDeck } from "../../foundation/tape-loop";
import { whenWords } from "../../foundation/when-words";
import { offWords, verdictWords, type LoopResult } from "./result";
import { loadTape } from "./tape";

type PlayerStatus = "idle" | "loading" | "playing" | "failed";

export function MakeItResult(props: { result: ResultEnvelope; read: LoopResult }): JSX.Element {
  const made = () => whenWords(props.result.t);
  const [status, setStatus] = createSignal<PlayerStatus>("idle");
  // Known once the recording has been loaded, which a press of Play does.
  const [credit, setCredit] = createSignal<StemCredit>();
  let deck: TapeDeck | undefined;
  /** The page has been left. Sound that finishes loading after that must not start. */
  let gone = false;

  /** Loads the tape on the first press, then plays the student's loop as they treated it. */
  const togglePlay = async () => {
    if (status() === "loading") return;
    if (deck) {
      if (deck.mode() === "stopped") deck.playLoop();
      else deck.stop();
      setStatus(deck.mode() === "stopped" ? "idle" : "playing");
      return;
    }
    // The sound system starts on a press, as browsers require, before anything is waited for.
    unlockAudio();
    const context = audioContext();
    if (!context) {
      setStatus("failed");
      return;
    }
    setStatus("loading");
    try {
      const tape = await loadTape(props.read.lesson, import.meta.env.BASE_URL, location.href);
      if (gone) return;
      setCredit(tape.credit);
      deck = createTapeDeck(context, tape.deck);
      deck.setCut(props.read.start, Math.min(props.read.end, tape.length));
      deck.setChain(props.read.chain);
      deck.setOver(props.read.over);
      deck.playLoop();
      setStatus("playing");
    } catch {
      if (!gone) setStatus("failed");
    }
  };

  onSettled(() => () => {
    gone = true;
    deck?.destroy();
  });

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
          Made with an earlier version of this lesson. The numbers below are the ones the student's loop had then.
        </p>
      </Show>

      <section class="panel">
        <h2>The loop</h2>
        <div class="actions">
          <button class="button primary" type="button" disabled={status() === "loading"} onClick={togglePlay}>
            {status() === "playing" ? "Stop" : "Play the loop"}
          </button>
        </div>
        <Show when={status() === "loading"}>
          <p class="hint">Loading the tape…</p>
        </Show>
        <Show when={status() === "failed"}>
          <p class="notice" role="status">
            The tape could not be loaded. It may not be on this site yet. If it should be, check your connection and
            reload the page.
          </p>
        </Show>
        <Show
          when={props.read.treatments.length > 0 || props.read.over}
          fallback={<p class="hint">The loop is plain: no treatment was used.</p>}
        >
          <p>Treated with:</p>
          <ul>
            <For each={props.read.treatments}>{(treatment) => <li>{treatment}</li>}</For>
            <Show when={props.read.over && props.read.lesson.over}>{(over) => <li>{over().name}</li>}</Show>
          </ul>
        </Show>
      </section>

      <dl class="facts">
        <div>
          <dt>First check</dt>
          <dd>{offWords(props.read.firstOffMs)}</dd>
        </div>
        <div>
          <dt>Latest check</dt>
          <dd>{offWords(props.read.lastOffMs)}</dd>
        </div>
        <div>
          <dt>Adjustments</dt>
          <dd>{props.read.adjustments}</dd>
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

      <p class="hint">
        A loop passes when its length is within {props.read.lesson.withinMs} ms of a whole number of bars of the
        recording, wherever it starts. The first check shows what the student cut by ear, before being told anything. A
        mark, a nudge and a drag each count as one adjustment. The treatments are not graded.
      </p>
      <p class="hint">
        The whole result is carried in this page's address and is stored nowhere else. It can show that a link was
        edited by accident, but it is not secure against deliberate changes. The name is whatever the student typed and
        is not checked. Lesson version {props.result.c}.
      </p>
      <p>
        <a href={activityUrl(props.read.lesson.id)}>Open this activity</a>
      </p>
      <RecordingCredit credit={credit()} />
    </main>
  );
}
