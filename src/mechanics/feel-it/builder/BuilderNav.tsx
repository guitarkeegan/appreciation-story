/** Moving around the lesson builder: the step list at the top, and the bottom of the page. */
import { For, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import { FORMAT_VERSION } from "../spec";
import { STEP_NAMES, STEPS, type Step } from "./draft";
import styles from "./Builder.module.css";

/** Every step, each open at any time. */
export function StepList(props: { current: Step; onGo: (step: Step) => void }): JSX.Element {
  return (
    <nav aria-label="Steps">
      <ol class={styles.steps}>
        <For each={STEPS}>
          {(name, index) => (
            <li>
              <button
                class={styles.step}
                type="button"
                aria-current={props.current === name ? "step" : undefined}
                onClick={() => props.onGo(name)}
              >
                {index() + 1}. {STEP_NAMES[name]}
              </button>
            </li>
          )}
        </For>
      </ol>
    </nav>
  );
}

/** Back and next, and starting a new lesson. */
export function BuilderFooter(props: {
  previous: Step | undefined;
  next: Step | undefined;
  onGo: (step: Step) => void;
  /** The lesson was opened from a link, so a new lesson closes it and does not clear it. */
  fromLink: boolean;
  /** "Start a new lesson" was pressed and is waiting to be confirmed. */
  confirming: boolean;
  onConfirming: (confirming: boolean) => void;
  onStartOver: () => void;
}): JSX.Element {
  return (
    <footer class={["activity", styles.bottom]}>
      <div class="actions">
        <Show when={props.previous}>
          {(previous) => (
            <button class="button" type="button" onClick={() => props.onGo(previous())}>
              Back: {STEP_NAMES[previous()]}
            </button>
          )}
        </Show>
        <Show when={props.next}>
          {(next) => (
            <button class="button primary" type="button" onClick={() => props.onGo(next())}>
              Next: {STEP_NAMES[next()]}
            </button>
          )}
        </Show>
      </div>
      <p class="hint">
        <Show
          when={props.confirming}
          fallback={
            <button class="link" type="button" onClick={() => props.onConfirming(true)}>
              Start a new lesson
            </button>
          }
        >
          <Show
            when={!props.fromLink}
            fallback="This closes the lesson and drops any changes you have not shared. Its link still opens it as it was."
          >
            This clears everything typed here.
          </Show>{" "}
          <button class="link" type="button" onClick={() => props.onStartOver()}>
            {props.fromLink ? "Close it and start a new lesson" : "Clear it and start a new lesson"}
          </button>{" "}
          <button class="link" type="button" onClick={() => props.onConfirming(false)}>
            Keep this lesson
          </button>
        </Show>
      </p>
      <p class="hint">
        Your work is kept in this browser until you start a new lesson. Lesson format version {FORMAT_VERSION}.
      </p>
    </footer>
  );
}
