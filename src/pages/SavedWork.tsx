/**
 * Everything the site has saved in this browser, with a way to clear it. The
 * home page shows it in debug mode only: a student who could clear a lesson
 * could redo a first check or reset a take count.
 */
import { createSignal, For, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import { findLesson } from "../foundation/lesson";
import { lessonIdOfKey, removeStored, storedKeys } from "../foundation/storage";
import styles from "./home.module.css";

/** The title of the lesson a key belongs to. Nothing for a key that is not a lesson's. */
function lessonTitle(key: string): string | undefined {
  const id = lessonIdOfKey(key);
  return id ? findLesson(id)?.title : undefined;
}

export function SavedWork(): JSX.Element {
  const [keys, setKeys] = createSignal(storedKeys());

  const clear = (cleared: string[]) => {
    cleared.forEach(removeStored);
    setKeys(storedKeys());
  };
  const clearAll = () => {
    if (confirm("Clear everything this site has saved in this browser?")) clear(storedKeys());
  };

  return (
    <section>
      <h2>Saved in this browser</h2>
      <p class="hint">Shown in debug mode only. A cleared item cannot be brought back.</p>
      <Show when={keys().length > 0} fallback={<p>Nothing is saved.</p>}>
        <ul class={styles.savedList}>
          <For each={keys()}>
            {(key) => (
              <li>
                <span>
                  <Show when={lessonTitle(key)}>{(title) => <strong>{title()}</strong>}</Show>
                  <span class={styles.savedKey}>{key}</span>
                </span>
                <button class="button" type="button" onClick={() => clear([key])}>
                  Clear<span class="visually-hidden"> {key}</span>
                </button>
              </li>
            )}
          </For>
        </ul>
        <div class="actions">
          <button class="button" type="button" onClick={clearAll}>
            Clear everything
          </button>
        </div>
      </Show>
    </section>
  );
}
