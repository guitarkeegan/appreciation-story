/** The last step of the lesson builder: the student link, the setup link and the assignment code. */
import { Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import { createUrl, playUrl } from "../../../foundation/lesson-link";
import { CopyRow } from "./CopyRow";
import type { Problem, Step } from "./draft";
import { NotReady, StepHeading } from "./StepParts";
import styles from "./ShareStep.module.css";

export function ShareStep(props: {
  /** The lesson as it sits in a link. Undefined until the lesson is ready. */
  link: string | undefined;
  code: string | undefined;
  siteRoot: string;
  /** Everything still to fix, on any step. */
  problems: readonly Problem[];
  onGo: (step: Step) => void;
  /** Shown above the links when a lesson opened from a link has been changed. */
  notice: JSX.Element;
}): JSX.Element {
  return (
    <section class="panel">
      <StepHeading text="Share the lesson" />
      <Show when={props.link} fallback={<NotReady problems={props.problems} onGo={props.onGo} />}>
        {(encoded) => (
          <>
            {props.notice}
            <p>Keep all three of these. Nothing is saved on this site.</p>
            <div class={styles.kept}>
              <CopyRow
                label="Student link"
                value={playUrl(encoded(), props.siteRoot)}
                hint="Give this to your students. It opens the lesson."
              />
              <CopyRow
                label="Setup link"
                value={createUrl(encoded(), props.siteRoot)}
                hint="This reopens the lesson in the builder. It is your only saved copy, so keep it somewhere safe."
              />
              <div>
                <p>
                  <strong>Assignment code</strong>
                </p>
                <p class={["code", styles.bigCode]}>{props.code}</p>
                <p class="hint">
                  Every result from this lesson shows this code. A result with a different code came from a lesson
                  with different settings. Changing anything here makes a new code and a new student link.
                </p>
              </div>
            </div>
            <div class="actions">
              <a class="button" href={playUrl(encoded(), props.siteRoot)} target="_blank" rel="noopener">
                Open the student page
              </a>
            </div>
          </>
        )}
      </Show>
    </section>
  );
}
