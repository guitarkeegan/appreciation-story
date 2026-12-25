/**
 * The credit of a recording the app plays: who made it and the licence it is
 * shared under. A licence can require the credit wherever the recording is
 * heard, so every screen that plays a stem set shows this. A set with no
 * credit shows nothing.
 */
import { Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import type { StemCredit } from "../foundation/stems";

export function RecordingCredit(props: { credit: StemCredit | undefined }): JSX.Element {
  return (
    <Show when={props.credit}>
      {(credit) => (
        <p class="hint">
          Recording: {credit().text}{" "}
          <Show when={credit().licence}>
            Licence:{" "}
            <Show when={credit().licenceUrl} fallback={credit().licence}>
              <a href={credit().licenceUrl} target="_blank" rel="license noopener">
                {credit().licence}
              </a>
            </Show>
            .
          </Show>
        </p>
      )}
    </Show>
  );
}
