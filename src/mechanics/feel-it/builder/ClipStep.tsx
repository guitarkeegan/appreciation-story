/** Step two of the lesson builder: setting where the clip starts and stops. */
import { Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import { LIMITS } from "../spec";
import { clockWords } from "../words";
import type { ClipPlayer } from "./clip-player";
import type { Draft, Problem } from "./draft";
import { Todo, type DraftProps, type FieldEvent } from "./StepParts";
import shared from "./StepParts.module.css";

export function ClipStep(
  props: DraftProps & {
    videoReady: boolean;
    /** The video is ready and the clip has a start and a later stop. */
    clipReady: boolean;
    /** The clip in seconds. NaN where a time is missing or cannot be read. */
    clip: { start: number; stop: number };
    /** The clip is being played, to hear it. */
    playing: boolean;
    /** Why the clip did not play, if it did not. */
    note: string;
    player: ClipPlayer;
    problems: readonly Problem[];
  },
): JSX.Element {
  const type = (key: keyof Draft) => (event: FieldEvent) => props.onField(key, event.currentTarget.value);

  /** Puts the player's current position, to a tenth of a second, in a time field. */
  const mark = (key: "startSec" | "stopSec") => {
    const position = props.player.time();
    if (position !== undefined) props.onField(key, clockWords(position));
  };

  /** One button starts the clip and stops it, so keyboard focus stays on it throughout. */
  const toggle = () => {
    if (props.playing) props.player.stop();
    else props.player.play({ mode: "clip", start: props.clip.start, stop: props.clip.stop });
  };

  return (
    <section class="panel">
      <h2 tabindex="-1">Set the clip</h2>
      <p>
        Students hear the video from the start time to the stop time, then keep tapping alone. Play the video, and
        mark each time as it goes by. You can also type a time in minutes and seconds, such as 1:05.
      </p>
      <div class={shared.row}>
        <div class={shared.grow}>
          <label class="field">
            <span>Start time</span>
            <input
              class="text-field short"
              type="text"
              autocomplete="off"
              placeholder="0:00"
              value={props.draft.startSec}
              onInput={type("startSec")}
            />
          </label>
          <button class="button" type="button" disabled={!props.videoReady} onClick={() => mark("startSec")}>
            Mark start
          </button>
        </div>
        <div class={shared.grow}>
          <label class="field">
            <span>Stop time</span>
            <input
              class="text-field short"
              type="text"
              autocomplete="off"
              placeholder="0:00"
              value={props.draft.stopSec}
              onInput={type("stopSec")}
            />
          </label>
          <button class="button" type="button" disabled={!props.videoReady} onClick={() => mark("stopSec")}>
            Mark stop
          </button>
        </div>
      </div>
      <Show when={props.clipReady}>
        <p>
          The clip runs from {clockWords(props.clip.start)} to {clockWords(props.clip.stop)}.
        </p>
      </Show>
      <div class="actions">
        <button class={["button", { primary: !props.playing }]} type="button" disabled={!props.clipReady} onClick={toggle}>
          {props.playing ? "Stop" : "Play the clip"}
        </button>
      </div>
      <p class="hint" role="status">
        {props.note}
      </p>
      <p class="hint">
        The clip must run at least {LIMITS.clipMinSec} seconds. A few bars are enough to find the tempo.
      </p>
      <Todo problems={props.problems} />
    </section>
  );
}
