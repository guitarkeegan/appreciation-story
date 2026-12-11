/**
 * The hand-in step every activity ends with: the student types their name,
 * copies their result link and pastes it into Canvas. There is no link until
 * a name is typed.
 */
import { createSignal, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import { copyText } from "../foundation/copy";
import { cleanName, MAX_NAME_LENGTH } from "../foundation/result-link";
import { loadStudentName, saveStudentName } from "../foundation/storage";
import styles from "./HandIn.module.css";

export interface HandInProps {
  /** The result link for a name. Empty while there is no result to hand in. */
  linkFor: (name: string) => string;
  /** What the link holds beside the name, such as "your first take and your best take". */
  carries: string;
}

export function HandIn(props: HandInProps): JSX.Element {
  const [typedName, setTypedName] = createSignal(loadStudentName());
  // The link that was copied, or shown to copy by hand. A link that has
  // changed since, with a new name or a new result, is not the one copied.
  const [copied, setCopied] = createSignal("");
  const [manual, setManual] = createSignal("");
  let linkField: HTMLInputElement | undefined;

  const link = () => props.linkFor(cleanName(typedName()));

  const typeName = (typed: string) => {
    setTypedName(typed);
    saveStudentName(cleanName(typed));
  };

  const copyLink = async () => {
    const address = link();
    if (await copyText(address)) {
      setCopied(address);
    } else {
      // Clipboard access can be refused; show the link to copy by hand.
      setManual(address);
      setTimeout(() => linkField?.select(), 60);
    }
  };

  return (
    <div class={styles.handin}>
      <h3>Hand it in</h3>
      <p>
        Type your name, then copy your result link and paste it into your Canvas assignment. The link carries your name,{" "}
        {props.carries}.
      </p>
      <label class="field">
        <span>Your name, as it appears in Canvas</span>
        <input
          class="text-field"
          type="text"
          autocomplete="name"
          autocapitalize="words"
          spellcheck="false"
          maxlength={MAX_NAME_LENGTH}
          value={typedName()}
          onInput={(event) => typeName(event.currentTarget.value)}
        />
      </label>
      <p class="hint">Your name is kept on this device and in your link, and nowhere else.</p>
      <div class="actions">
        <button class="button primary" type="button" disabled={!link()} onClick={copyLink}>
          Copy result link
        </button>
        <Show when={link()}>
          <a class="button" href={link()} target="_blank" rel="noopener">
            See the result page
          </a>
        </Show>
      </div>
      <p class="hint" role="status">
        <Show when={!link()}>Type your name to get your link.</Show>
        <Show when={link() && copied() === link()}>Copied. Paste it into Canvas.</Show>
        <Show when={link() && manual() === link()}>Copying was blocked. Select the link below and copy it.</Show>
      </p>
      <Show when={link() && manual() === link()}>
        <input
          class="text-field copy"
          type="text"
          readonly
          aria-label="Result link"
          value={link()}
          ref={(element) => (linkField = element)}
        />
      </Show>
    </div>
  );
}
