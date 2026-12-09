/** Pieces that more than one step of the lesson builder shows. */
import { For, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import type { FieldError } from "../spec";
import { STEP_NAMES, type Draft, type Problem, type Step } from "./draft";
import styles from "./StepParts.module.css";

/** Typing in one of a step's fields. */
export type FieldEvent = InputEvent & { currentTarget: HTMLInputElement | HTMLTextAreaElement };

/** What a step is given so that it can show the draft and change it. */
export interface DraftProps {
  draft: Draft;
  onField: (key: keyof Draft, value: string) => void;
}

/** Settings that failed their checks, each under the name the JSON gives it. */
export function FailedSettings(props: { errors: readonly FieldError[] }): JSX.Element {
  return (
    <ul class={styles.todo}>
      <For each={props.errors}>
        {(error) => (
          <li>
            <code class="code">{error.field}</code> {error.message}
          </li>
        )}
      </For>
    </ul>
  );
}

/** What is still to do on one step. */
export function Todo(props: { problems: readonly Problem[] }): JSX.Element {
  return (
    <Show when={props.problems.length > 0}>
      <p class="hint">Still to do on this step:</p>
      <ul class={["hint", styles.todo]}>
        <For each={props.problems}>{(problem) => <li>{problem.words}</li>}</For>
      </ul>
    </Show>
  );
}

/** Everything still to fix before the lesson can be tried or shared, with the way to each. */
export function NotReady(props: { problems: readonly Problem[]; onGo: (step: Step) => void }): JSX.Element {
  return (
    <>
      <p>The lesson is not ready yet. These need fixing first:</p>
      <ul class={styles.todo}>
        <For each={props.problems}>
          {(problem) => (
            <li>
              {problem.words}{" "}
              <button class="link" type="button" onClick={() => props.onGo(problem.step)}>
                Go to {STEP_NAMES[problem.step]}
              </button>
            </li>
          )}
        </For>
      </ul>
    </>
  );
}

/** Shown once a lesson opened from a link has been changed. */
export function ChangedNotice(props: {
  changed: boolean;
  /** The changed lesson's assignment code, once it is ready to share. */
  code: string | undefined;
  /** The code of the lesson as it was opened. */
  openedCode: string | undefined;
  onUndo: () => void;
}): JSX.Element {
  return (
    <Show when={props.changed}>
      <div class="notice" role="status">
        <p>
          You have changed this lesson since it was opened from its link.{" "}
          <Show when={props.code} fallback="When it is ready, it will have a new assignment code and a new student link.">
            It now has a new assignment code, <strong>{props.code}</strong>
            <Show when={props.openedCode}>
              {" "}
              in place of <strong>{props.openedCode}</strong>
            </Show>
            , and a new student link.
          </Show>{" "}
          Students who use the old link will hand in results with the old code.
        </p>
        <button class="link" type="button" onClick={() => props.onUndo()}>
          Undo the changes and go back to the lesson as it was opened
        </button>
      </div>
    </Show>
  );
}
