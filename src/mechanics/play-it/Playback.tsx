/**
 * A playback: one take replayed with the generated players around it, and
 * drawn, so the orchestra can be seen as well as heard. It holds the
 * student's line and the players and nothing else: no click, and no other
 * element of any song.
 *
 * The activity and the result page both use it. The same line, looseness and
 * seed always give the same players.
 */
import { createEffect, createMemo, createSignal, For, onSettled, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import type { PlayItLesson } from "../../foundation/lesson";
import type { Playback as Playing, ToneEngine } from "../../foundation/tone";
import { drawLines } from "./drawing";
import type { Instrument } from "./instrument";
import type { Line } from "./path";
import { countBy, playedLines } from "./played-lines";
import { generatePlayers, type Player } from "./players";
import { takeSeconds, type TakeKind, type TakeShape } from "./rules";
import styles from "./Playback.module.css";

export interface PlaybackProps {
  lesson: PlayItLesson;
  /** The take the line was played in. */
  shape: TakeShape;
  kind: TakeKind;
  line: Line;
  instrument: Instrument;
  /** From 0 (tight) to 1 (scattered). */
  looseness: number;
  seed: number;
  engine: ToneEngine;
  /** What this playback is, for a screen reader, such as "Your answer with the orchestra". */
  label: string;
  /** Whose line it is, as the words on screen say it: "your" in the activity, "the student's" on a result page. */
  whose: string;
  /** Adds the optional panel that explains how the players are made. */
  explain?: boolean;
  /** Debug mode: lists the players' rhythm habits. */
  debug?: boolean;
}

/** A moment before the first note, so the sound system has every line in hand. */
const LEAD_SEC = 0.3;
/** How long the dial must rest before a playback in progress starts again with the new players. */
const SETTLE_MS = 250;

const HABIT_WORDS: Record<Player["habit"], string> = {
  follows: "follow your note lengths",
  held: "hold through your short rests",
  pulse: "repeat one note length",
  pattern: "repeat a short pattern",
};

export function Playback(props: PlaybackProps): JSX.Element {
  const players = createMemo(() =>
    generatePlayers({
      line: props.line,
      kind: props.kind,
      looseness: props.looseness,
      seed: props.seed,
      shape: props.shape,
      orchestra: props.lesson.orchestra,
      seats: props.lesson.sound.seats.count,
      rules: props.lesson.rules,
    }),
  );
  const [playing, setPlaying] = createSignal(false);
  const [barNow, setBarNow] = createSignal(0);

  let canvas!: HTMLCanvasElement;
  let playhead!: HTMLDivElement;
  let sound: Playing | undefined;
  let frame = 0;
  let settle: ReturnType<typeof setTimeout> | undefined;
  /** What to draw, kept for when the drawing changes size or the page changes colour. */
  let latest: { own: Line; players: Player[]; climb: boolean } | undefined;

  const redraw = () => {
    if (latest) {
      drawLines(canvas, { own: latest.own, players: latest.players.map((player) => player.line), climb: latest.climb });
    }
  };

  /** With reduced motion the marker moves a bar at a time. Otherwise it glides. */
  const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const showProgress = (progress: number) => {
    const bars = props.shape.bars;
    const shownAt = reducedMotion() ? Math.floor(progress * bars) / bars : progress;
    playhead.style.left = `${(shownAt * 100).toFixed(2)}%`;
    setBarNow(Math.min(bars, Math.floor(progress * bars) + 1));
  };

  const stop = () => {
    cancelAnimationFrame(frame);
    clearTimeout(settle);
    sound?.stop();
    sound = undefined;
    setPlaying(false);
  };

  const follow = () => {
    const progress = sound?.progress() ?? 1;
    // Another playback or a take may have stopped this one.
    if (progress >= 1) {
      stop();
      return;
    }
    showProgress(progress);
    frame = requestAnimationFrame(follow);
  };

  const playFrom = (from: number) => {
    stop();
    props.engine.wake();
    props.engine.stopAll();
    const lines = playedLines(props.lesson, props.shape, { line: props.line, instrument: props.instrument }, players());
    const swellFrom = props.kind === "climb" ? props.lesson.sound.swellFrom : undefined;
    sound = props.engine.play(lines, { totalSec: takeSeconds(props.shape), swellFrom, from }, LEAD_SEC);
    setPlaying(true);
    showProgress(from);
    frame = requestAnimationFrame(follow);
  };

  // New players: draw them, and if they changed mid-playback, carry on from the same place with them.
  createEffect(
    () => ({ own: props.line, players: players(), climb: props.kind === "climb" }),
    (next) => {
      latest = next;
      redraw();
      if (!sound) return;
      clearTimeout(settle);
      settle = setTimeout(() => {
        if (sound) playFrom(Math.min(0.999, sound.progress()));
      }, SETTLE_MS);
    },
  );

  onSettled(() => {
    const resized = new ResizeObserver(redraw);
    resized.observe(canvas);
    const scheme = window.matchMedia("(prefers-color-scheme: dark)");
    scheme.addEventListener("change", redraw);
    redraw();
    return () => {
      resized.disconnect();
      scheme.removeEventListener("change", redraw);
      stop();
    };
  });

  const families = () => countBy(players(), (player) => player.family.name);
  const habits = () => countBy(players(), (player) => HABIT_WORDS[player.habit]);

  return (
    <div class={styles.playback}>
      <div class={styles.drawing}>
        <canvas
          class={styles.canvas}
          ref={(element) => (canvas = element)}
          role="img"
          aria-label={`${props.label}. A drawing of ${props.whose} line and the lines of ${players().length} players across ${props.shape.bars} bars, with low notes at the bottom and high notes at the top.`}
        />
        <div class={styles.playhead} ref={(element) => (playhead = element)} hidden={!playing()} />
      </div>
      <p class="hint">
        The thick line is {props.whose} instrument. Each thin line is one player. A gap in a line is a rest.
      </p>
      <div class="actions">
        <Show
          when={playing()}
          fallback={
            <button class="button primary" type="button" onClick={() => playFrom(0)}>
              Play
            </button>
          }
        >
          <button class="button" type="button" onClick={stop}>
            Stop
          </button>
        </Show>
        <p class={styles.counter} role="status">
          <Show when={playing()}>
            Bar {barNow()} of {props.shape.bars}
          </Show>
        </p>
      </div>

      <Show when={props.explain}>
        <details class={styles.explain}>
          <summary>How this works</summary>
          <p>
            The players are not recordings and not an AI. Each one is made by a few rules and some chance: which
            instrument it plays, how high or low, where it sits, how closely it follows the line, whether it runs a
            little ahead or behind, and how it likes to place its notes.
          </p>
          <p>
            The chance is fixed by one number, chosen when you started, so this orchestra plays the same way every time
            you press Play, and your instructor hears the players you heard.
          </p>
          <p>
            This orchestra has {players().length} players:{" "}
            {families()
              .map(([name, count]) => `${count} ${name.toLowerCase()}`)
              .join(", ")}
            .
          </p>
        </details>
      </Show>

      <Show when={props.debug}>
        <ul class={styles.debug}>
          <li>
            seed {props.seed}, looseness {props.looseness.toFixed(2)}
          </li>
          <For each={habits()} keyed={([habit]) => habit}>
            {(row) => (
              <li>
                {row()[1]} {row()[0]}
              </li>
            )}
          </For>
        </ul>
      </Show>
    </div>
  );
}
