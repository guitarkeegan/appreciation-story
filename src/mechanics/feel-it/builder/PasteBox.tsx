/** The "paste JSON" box on the builder's first step, for a lesson an agent or a person wrote as JSON. */
import { Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import { AGENT_INSTRUCTIONS_PATH, SCHEMA_PATH } from "../schema";
import { specFromJson, type FieldError } from "../spec";
import { draftFromBody, draftFromSpec, type Draft } from "./draft";
import { FailedSettings } from "./StepParts";
import stepStyles from "./StepParts.module.css";
import styles from "./PasteBox.module.css";

/** What the box holds. The builder keeps it, so it is still there after a visit to another step. */
export interface Pasted {
  json: string;
  /** What happened when the JSON was last read. */
  note: string;
  errors: FieldError[];
}

export function blankPasted(): Pasted {
  return { json: "", note: "", errors: [] };
}

export function PasteBox(props: {
  pasted: Pasted;
  onPasted: (change: Partial<Pasted>) => void;
  /** Fills the builder with what was read. */
  onFill: (draft: Draft) => void;
  siteRoot: string;
}): JSX.Element {
  /** Fills the builder from the pasted lesson, and names whatever fails. */
  const fill = () => {
    const read = specFromJson(props.pasted.json);
    const errors = !read.ok && read.reason === "invalid" ? read.errors : [];
    let note: string;
    if (read.ok) {
      props.onFill(draftFromSpec(read.spec));
      note = "The builder is filled in from your JSON. Go through the steps to check and try the lesson.";
    } else if (read.reason === "invalid") {
      props.onFill(draftFromBody(read.body));
      note = "What could be read is filled in. These settings need fixing, here or in the steps:";
    } else if (read.reason === "version") {
      note = "This JSON is for a version of the lesson format that this site does not have.";
    } else {
      note = read.reason === "missing" ? "Paste the JSON first." : "This is not JSON, or not a lesson in { }.";
    }
    props.onPasted({ note, errors });
  };

  return (
    <details class={stepStyles.advanced}>
      <summary>Have the lesson as JSON? Paste it here</summary>
      <p class="hint">
        For a lesson written by an AI agent or by hand. The format is described in the{" "}
        <a href={props.siteRoot + AGENT_INSTRUCTIONS_PATH}>instructions for agents</a> and the{" "}
        <a href={props.siteRoot + SCHEMA_PATH}>lesson schema</a>.
      </p>
      <label class="field">
        <span>Lesson JSON</span>
        <textarea
          class={["text-field", styles.json]}
          rows="8"
          spellcheck="false"
          autocomplete="off"
          value={props.pasted.json}
          onInput={(event) => props.onPasted({ json: event.currentTarget.value })}
        />
      </label>
      <div class="actions">
        <button class="button" type="button" onClick={fill}>
          Fill in the builder from this JSON
        </button>
      </div>
      <div role="status">
        <p class="hint">{props.pasted.note}</p>
        <Show when={props.pasted.errors.length > 0}>
          <FailedSettings errors={props.pasted.errors} />
        </Show>
      </div>
    </details>
  );
}
