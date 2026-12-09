/** Step one of the lesson builder: choosing the video. */
import { Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import type { Draft, Problem } from "./draft";
import { PasteBox, type Pasted } from "./PasteBox";
import { Todo, type DraftProps, type FieldEvent } from "./StepParts";

export function VideoStep(
  props: DraftProps & {
    /** The video has loaded and can be played here. */
    videoReady: boolean;
    problems: readonly Problem[];
    pasted: Pasted;
    onPasted: (change: Partial<Pasted>) => void;
    onFill: (draft: Draft) => void;
    siteRoot: string;
  },
): JSX.Element {
  return (
    <section class="panel">
      <h2 tabindex="-1">Choose the video</h2>
      <label class="field">
        <span>YouTube link</span>
        <input
          class="text-field"
          type="url"
          inputmode="url"
          autocomplete="off"
          spellcheck="false"
          placeholder="https://www.youtube.com/watch?v=…"
          value={props.draft.video}
          onInput={(event: FieldEvent) => props.onField("video", event.currentTarget.value)}
        />
      </label>
      <p class="hint">
        Paste the link to the song on YouTube. An official upload is the safest choice: an unofficial one can
        disappear in the middle of a term, and the lesson stops working when it does.
      </p>
      <Show when={props.videoReady}>
        <p role="status">The video plays here, so students can use it.</p>
      </Show>
      <Todo problems={props.problems} />
      <PasteBox pasted={props.pasted} onPasted={props.onPasted} onFill={props.onFill} siteRoot={props.siteRoot} />
    </section>
  );
}
