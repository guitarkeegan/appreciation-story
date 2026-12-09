/** Step four of the lesson builder: the title, the intro, and how a take is passed. */
import { Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import { DEFAULTS, LIMITS } from "../spec";
import type { Draft, Problem } from "./draft";
import { Todo, type DraftProps, type FieldEvent } from "./StepParts";
import shared from "./StepParts.module.css";

export function WordsStep(
  props: DraftProps & {
    /** How many beats students tap alone, once the lesson is ready. */
    tapsAlone: number | undefined;
    problems: readonly Problem[];
  },
): JSX.Element {
  const type = (key: keyof Draft) => (event: FieldEvent) => props.onField(key, event.currentTarget.value);

  return (
    <section class="panel">
      <h2 tabindex="-1">Write the words</h2>
      <label class="field">
        <span>Title</span>
        <input class="text-field" type="text" maxlength={LIMITS.titleChars} value={props.draft.title} onInput={type("title")} />
      </label>
      <label class="field">
        <span>Intro, one paragraph per line</span>
        <textarea
          class="text-field"
          rows="5"
          maxlength={LIMITS.introChars + LIMITS.introParagraphs}
          placeholder={DEFAULTS.intro.join("\n")}
          value={props.draft.intro}
          onInput={type("intro")}
        />
      </label>
      <p class="hint">
        Leave the intro empty to use these words: "{DEFAULTS.intro.join(" ")}" Students see plain text: links and
        formatting are not kept. At most {LIMITS.introChars} characters in {LIMITS.introParagraphs} paragraphs.
      </p>
      <Show when={props.tapsAlone}>
        <p>Students tap {props.tapsAlone} beats alone.</p>
      </Show>

      <details class={shared.advanced}>
        <summary>Advanced: how a take is passed</summary>
        <p class="hint">
          These start at the values of this site's own lesson. A take passes when its tempo is within the pass mark
          and it is rated Steady.
        </p>
        <label class="field">
          <span>Tempo pass mark: within this percentage of the target</span>
          <input
            class="text-field short"
            type="text"
            inputmode="decimal"
            value={props.draft.passWithinPct}
            onInput={type("passWithinPct")}
          />
        </label>
        <label class="field">
          <span>Steady: tap-to-tap variation under this percentage</span>
          <input
            class="text-field short"
            type="text"
            inputmode="decimal"
            value={props.draft.steadyUnderPct}
            onInput={type("steadyUnderPct")}
          />
        </label>
        <label class="field">
          <span>Wobbly: variation under this percentage. Above it is Inconsistent</span>
          <input
            class="text-field short"
            type="text"
            inputmode="decimal"
            value={props.draft.wobblyUnderPct}
            onInput={type("wobblyUnderPct")}
          />
        </label>
      </details>
      <Todo problems={props.problems} />
    </section>
  );
}
