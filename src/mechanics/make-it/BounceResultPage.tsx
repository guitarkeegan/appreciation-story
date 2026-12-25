/**
 * The result page for a bounce. It shows the path the student took and their
 * two answers, and plays the mix as they left it.
 */
import { createSignal, For, onSettled, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import { RecordingCredit } from "../../components/RecordingCredit";
import { audioContext, unlockAudio } from "../../foundation/audio";
import { createFourTrack, type FourTrack } from "../../foundation/four-track";
import { activityUrl } from "../../foundation/lesson";
import type { ResultEnvelope } from "../../foundation/result-link";
import type { StemCredit } from "../../foundation/stems";
import { whenWords } from "../../foundation/when-words";
import { bounceVerdictWords, pathWords, questionWords, type BounceResult } from "./bounce-result";
import { loadBounceTape } from "./bounce-tape";

type PlayerStatus = "idle" | "loading" | "playing" | "failed";

export function BounceResultPage(props: { result: ResultEnvelope; read: BounceResult }): JSX.Element {
  const made = () => whenWords(props.result.t);
  const [status, setStatus] = createSignal<PlayerStatus>("idle");
  // Known once the recording has been loaded, which a press of Play does.
  const [credit, setCredit] = createSignal<StemCredit>();
  let machine: FourTrack | undefined;
  /** The page has been left. Sound that finishes loading after that must not start. */
  let gone = false;

  /** Loads the tape on the first press, then plays the student's mix. */
  const togglePlay = async () => {
    if (status() === "loading") return;
    if (machine) {
      if (machine.playing()) machine.pause();
      else machine.play();
      setStatus(machine.playing() ? "playing" : "idle");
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
      const tape = await loadBounceTape(props.read.lesson, import.meta.env.BASE_URL, location.href);
      if (gone) return;
      setCredit(tape.credit);
      machine = createFourTrack(context, tape);
      machine.setMix(props.read.mix);
      machine.play();
      setStatus("playing");
    } catch {
      if (!gone) setStatus("failed");
    }
  };

  onSettled(() => () => {
    gone = true;
    machine?.destroy();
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
        {bounceVerdictWords(props.read)}
      </p>

      <Show when={props.read.test}>
        <p class="notice">Test result: made in debug mode.</p>
      </Show>
      <Show when={props.read.earlier}>
        <p class="notice">Made with an earlier version of this lesson.</p>
      </Show>

      <section class="panel">
        <h2>The mix</h2>
        <div class="actions">
          <button class="button primary" type="button" disabled={status() === "loading"} onClick={togglePlay}>
            {status() === "playing" ? "Pause" : "Play the mix"}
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
        <Show when={props.read.overdubs.length > 0} fallback={<p class="hint">No new parts are on the tape.</p>}>
          <p>New parts:</p>
          <ul>
            <For each={props.read.overdubs}>{(part) => <li>{part}</li>}</For>
          </ul>
        </Show>
      </section>

      <section class="panel">
        <h2>The written answer</h2>
        <p>{props.read.lesson.written.prompt}</p>
        <Show when={props.read.written} fallback={<p class="hint">Not answered yet.</p>}>
          <blockquote>{props.read.written}</blockquote>
        </Show>
      </section>

      <dl class="facts">
        <div>
          <dt>The band asked for</dt>
          <dd>More {props.read.asked.toLowerCase()}</dd>
        </div>
        <div>
          <dt>The student</dt>
          <dd>{pathWords(props.read.path)}</dd>
        </div>
        <div>
          <dt>Multiple-choice question</dt>
          <dd>{questionWords(props.read)}</dd>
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
        The band asks for the instrument the student set quietest before the bounce. The activity is complete once both
        questions are answered. The multiple-choice question can be tried again, so only the first answer is a score.
        The mix and the written answer are not graded.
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
