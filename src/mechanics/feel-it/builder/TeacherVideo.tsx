/** The teacher's video in the lesson builder, with what to say while it loads, is blocked or fails. */
import { Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import type { VideoStatus } from "./clip-player";

export function TeacherVideo(props: {
  /** False on the steps that do not use the video. The player is kept, out of sight. */
  shown: boolean;
  status: VideoStatus;
  /** The browser will not start the video without a press on the video itself. */
  blocked: boolean;
  /** Hands over the element the player is put in. */
  mountRef: (element: HTMLDivElement) => void;
  onTryAgain: () => void;
}): JSX.Element {
  return (
    <>
      <section class="song" aria-label="The video" hidden={!props.shown || props.status === "none"}>
        <div class="song-frame" ref={(element) => props.mountRef(element)} />
        <Show when={props.status === "loading"}>
          <p class="hint">Loading the video…</p>
        </Show>
        <Show when={props.blocked}>
          <p class="notice" role="status">
            Press play on the video to start it.
          </p>
        </Show>
      </section>
      <Show when={props.shown && props.status === "failed"}>
        <p class="notice" role="status">
          This video cannot be played here. It may not exist, its owner may not allow it to be embedded in other
          sites, or it may not have loaded.{" "}
          <button class="link" type="button" onClick={() => props.onTryAgain()}>
            Try again
          </button>{" "}
          or choose another video.
        </p>
      </Show>
    </>
  );
}
