import { createSignal, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import { copyText } from "../../../foundation/copy";

/** A link with a button that copies it, and the link shown to copy by hand. */
export function CopyRow(props: { label: string; value: string; hint: string }): JSX.Element {
  const [state, setState] = createSignal<"idle" | "copied" | "manual">("idle");
  let field!: HTMLInputElement;
  const copy = async () => {
    if (await copyText(props.value)) {
      setState("copied");
    } else {
      // Clipboard access can be refused; the field is there to copy by hand.
      setState("manual");
      field.select();
    }
  };
  return (
    <div>
      <label class="field">
        <span>{props.label}</span>
        <input
          class="text-field copy"
          type="text"
          readonly
          value={props.value}
          ref={(element) => (field = element)}
          onFocus={(event) => event.currentTarget.select()}
        />
      </label>
      <p class="hint">{props.hint}</p>
      <div class="actions">
        <button class="button" type="button" onClick={copy}>
          Copy
        </button>
      </div>
      <p class="hint" role="status">
        <Show when={state() === "copied"}>Copied.</Show>
        <Show when={state() === "manual"}>Copying was blocked. The text is selected: copy it by hand.</Show>
      </p>
    </div>
  );
}
