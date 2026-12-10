/**
 * Step three of the lesson builder: tapping along with the clip to measure its
 * tempo, and setting the tempo and the bars students tap alone.
 *
 * As in the mechanic itself, tap timing is handled in plain variables, outside
 * the screen's reactive state, so drawing the screen can never delay a tap.
 */
import { For, onSettled, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import { playClick } from "../../../foundation/audio";
import { listenForTaps } from "../../../foundation/tap-input";
import { LIMITS, TAP_DEBOUNCE_MS } from "../spec";
import { measureTempo, summarizeTempo } from "../tempo";
import type { ClipPlayer } from "./clip-player";
import type { Problem } from "./draft";
import { StepHeading, Todo, typeInto, type DraftProps } from "./StepParts";
import settings from "./builder-settings.json";
import stepStyles from "./StepParts.module.css";
import styles from "./TempoStep.module.css";

export function TempoStep(
  props: DraftProps & {
    /** The video is ready and the clip has a start and a later stop. */
    clipReady: boolean;
    /** The clip in seconds. */
    clip: { start: number; stop: number };
    /** A tap-along run is going. */
    tapping: boolean;
    player: ClipPlayer;
    /** The tempo of each tap-along run so far. The builder keeps them between visits to this step. */
    readings: readonly number[];
    onReadings: (readings: number[]) => void;
    /** Why the last run gave no reading, or why the clip did not play. */
    note: string;
    onTapNote: (note: string) => void;
    /** How many beats students tap alone, once the lesson is ready. */
    tapsAlone: number | undefined;
    problems: readonly Problem[];
  },
): JSX.Element {
  let pad!: HTMLButtonElement;
  let tapAlongButton!: HTMLButtonElement;
  let taps: number[] = [];

  const measured = () => summarizeTempo(props.readings);

  const useMeasured = (tempos: readonly number[]) => {
    const summary = summarizeTempo(tempos);
    if (summary) props.onField("targetBpm", String(summary.bpm));
  };

  const finish = () => {
    // The tap pad is about to be hidden, and focus must not be left on it.
    setTimeout(() => tapAlongButton.focus(), 60);
    const bpm = measureTempo(taps, settings.tempoReading);
    if (bpm === undefined) {
      props.onTapNote("Not enough steady taps to measure. Tap on every beat until the clip stops.");
      return;
    }
    const next = [...props.readings, bpm];
    props.onReadings(next);
    // The first reading fills an empty tempo field. After that the teacher chooses.
    if (props.draft.targetBpm.trim() === "") useMeasured(next);
  };

  /** One button starts a run and stops it, so keyboard focus stays on it throughout. */
  const toggle = () => {
    if (props.tapping) {
      props.player.stop();
      return;
    }
    const started = props.player.play({
      mode: "tapping",
      start: props.clip.start,
      stop: props.clip.stop,
      onEnd: finish,
      // A click on the video moves keyboard focus into it; bring it back for tapping.
      onResumed: () => pad.focus({ preventScroll: true }),
    });
    if (!started) return;
    taps = [];
    setTimeout(() => pad.focus({ preventScroll: true }), 60);
  };

  const onTap = (timeMs: number) => {
    pad.classList.remove("pulse");
    void pad.offsetWidth;
    pad.classList.add("pulse");
    playClick("tap");
    taps.push(timeMs);
  };

  onSettled(() => {
    const player = props.player;
    // Taps count only while the song is sounding, not while it is stalled.
    return listenForTaps({ pad, debounceMs: TAP_DEBOUNCE_MS, enabled: () => player.sounding("tapping"), onTap });
  });

  return (
    <>
      <section class="panel">
        <StepHeading text="Set the tempo" />
        <p>
          Tap along with the clip to measure its tempo. Tap with any letter key, or the tap pad. Do it a few times: the
          readings should agree.
        </p>
        <div class="actions">
          <button
            class={["button", { primary: !props.tapping }]}
            type="button"
            disabled={!props.clipReady}
            ref={(element) => (tapAlongButton = element)}
            onClick={toggle}
          >
            {props.tapping ? "Stop" : "Tap along with the clip"}
          </button>
        </div>
        <Show when={!props.clipReady}>
          <p class="hint">Choose the video and set the clip first.</p>
        </Show>
        <p class="hint" role="status">
          {props.note}
        </p>
        <Show when={measured()}>
          {(summary) => (
            <>
              <p class={styles.measured} role="status">
                Measured: {summary().bpm} beats per minute
              </p>
              <p class="hint">
                <Show when={summary().readings > 1} fallback="From one reading. Take another to check it.">
                  From {summary().readings} readings, between {summary().lowest} and {summary().highest}.
                </Show>
              </p>
              <ol class={styles.readings}>
                <For each={props.readings}>{(bpm) => <li>{bpm.toFixed(1)}</li>}</For>
              </ol>
              <div class="actions">
                <button class="button" type="button" onClick={() => useMeasured(props.readings)}>
                  Use {summary().bpm}
                </button>
                <button class="link" type="button" onClick={() => props.onReadings([])}>
                  Clear the readings
                </button>
              </div>
            </>
          )}
        </Show>

        <label class="field">
          <span>Target tempo, in beats per minute</span>
          <input
            class="text-field short"
            type="text"
            inputmode="decimal"
            value={props.draft.targetBpm}
            onInput={typeInto(props, "targetBpm")}
          />
        </label>
        <div class={stepStyles.row}>
          <label class="field">
            <span>Beats in a bar</span>
            <input
              class="text-field short"
              type="text"
              inputmode="numeric"
              value={props.draft.beatsPerBar}
              onInput={typeInto(props, "beatsPerBar")}
            />
          </label>
          <label class="field">
            <span>Bars tapped alone</span>
            <input
              class="text-field short"
              type="text"
              inputmode="numeric"
              value={props.draft.bars}
              onInput={typeInto(props, "bars")}
            />
          </label>
        </div>
        <Show when={props.tapsAlone}>
          <p>Students tap {props.tapsAlone} beats alone.</p>
        </Show>
        <p class="hint">
          The tempo is the beat the student taps. In 12/8, for example, choose 4 slow beats in a bar or 12 fast ones,
          and set the tempo to match. Students may tap at most {LIMITS.scoredTapsMax} beats alone.
        </p>
        <Todo problems={props.problems} />
      </section>

      <div hidden={!props.tapping}>
        <button class="tap-pad" type="button" ref={(element) => (pad = element)}>
          Tap
        </button>
      </div>
    </>
  );
}
