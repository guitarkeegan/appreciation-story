/**
 * The second kind of "Make it": the student bounces a four-track tape. They
 * balance four tracks, mix them onto one, add new parts on the tracks that
 * frees, and are then asked for a change the bounce has made impossible.
 *
 * Everything about a particular lesson comes from its data file: the
 * recording, the tracks, the story and the questions. This file names no
 * instrument and no song.
 */
import { createSignal, For, onSettled, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import { HandIn } from "../../components/HandIn";
import { RecordingCredit } from "../../components/RecordingCredit";
import { audioContext, unlockAudio } from "../../foundation/audio";
import { createFourTrack, type FourTrack } from "../../foundation/four-track";
import type { BounceLesson } from "../../foundation/lesson";
import type { StemCredit } from "../../foundation/stems";
import { newAttemptCode, resultUrl } from "../../foundation/result-link";
import { lessonKey, loadStored, removeStored, saveStored } from "../../foundation/storage";
import type { ScreenOptions } from "../mechanic";
import { toEnvelope } from "./bounce-result";
import { loadBounceTape, type BounceTape } from "./bounce-tape";
import {
  answer,
  bounce,
  canFinish,
  finish,
  fitsLesson,
  goBack,
  liveWithIt,
  mixOf,
  newProgress,
  overdubCount,
  present,
  setFader,
  setOverdub,
  setOverdubLevel,
  setTrackOne,
  withTrack,
  write,
  type BounceProgress,
} from "./bouncing";
import styles from "./BounceDown.module.css";

type TapeStatus = "loading" | "ready" | "failed";

/** How often the bar that shows the position is redrawn. */
const WATCH_MS = 100;

/** What a free track's menu says when nothing is on it. */
const EMPTY = "";

export function BounceDown(lesson: BounceLesson, options: ScreenOptions): JSX.Element {
  const debug = options.mode === "debug";
  /** The ordinary page's saved copy. Debug mode keeps its own, and its clear button removes both. */
  const ordinaryKey = lessonKey("bounce", lesson.id);
  const storageKey = debug ? lessonKey("bounce", lesson.id, "debug") : ordinaryKey;
  const fresh = () => newProgress(newAttemptCode(), lesson);
  const stored = loadStored<BounceProgress>(storageKey);

  // A signal read straight after it is written still gives the old value, so
  // the latest progress is also kept in a plain variable for the handlers.
  let current: BounceProgress = fitsLesson(stored, lesson) ? stored : fresh();

  // ----- Screen state -----
  const [progress, setProgress] = createSignal<BounceProgress>(current);
  const [status, setStatus] = createSignal<TapeStatus>("loading");
  const [playing, setPlaying] = createSignal(false);
  /** The option of the multiple-choice question that is picked and not yet answered. */
  const [picked, setPicked] = createSignal<number | undefined>(undefined);
  const [credit, setCredit] = createSignal<StemCredit>();

  const step = () => progress().step;
  const bounced = () => step() !== "balance";

  let tape: BounceTape | undefined;
  let machine: FourTrack | undefined;
  let played: HTMLDivElement | undefined;

  // ----- Sound -----

  const setMachine = () => machine?.setMix(mixOf(lesson, { ...current, bounced: current.step !== "balance" }));

  const save = (next: BounceProgress) => {
    current = next;
    saveStored(storageKey, next);
    setProgress(next);
    setMachine();
  };

  const togglePlay = () => {
    if (!tape) return;
    if (!machine) {
      // The sound system starts on the first press, as browsers require.
      unlockAudio();
      const context = audioContext();
      if (!context) {
        setStatus("failed");
        return;
      }
      machine = createFourTrack(context, tape);
      setMachine();
    }
    if (machine.playing()) machine.pause();
    else machine.play();
    setPlaying(machine.playing());
  };

  onSettled(() => {
    let disposed = false;
    loadBounceTape(lesson, import.meta.env.BASE_URL, location.href).then(
      (loaded) => {
        if (disposed) return;
        tape = loaded;
        setCredit(loaded.credit);
        setStatus("ready");
      },
      () => disposed || setStatus("failed"),
    );
    // The bar is written to directly: nothing else on screen follows the position.
    const timer = setInterval(() => {
      if (!machine || !played) return;
      played.style.width = `${(machine.time() / machine.duration()) * 100}%`;
    }, WATCH_MS);
    return () => {
      disposed = true;
      clearInterval(timer);
      machine?.destroy();
    };
  });

  // ----- The student's moves -----

  const now = () => Math.floor(Date.now() / 1000);

  const giveAnswer = () => {
    const option = picked();
    if (option === undefined) return;
    save(answer(current, lesson, option, now()));
    setPicked(undefined);
  };

  /** Empty until the tape has been bounced and there is a name. */
  const link = (name: string) => {
    const envelope = toEnvelope(lesson, progress(), debug, name);
    return envelope ? resultUrl(envelope, options.siteRoot) : "";
  };

  // ----- Screen -----

  /** The part of the story for where the student is. */
  const story = (): string[] => {
    const words = lesson.words;
    const at = progress();
    const lines = {
      balance: at.path === "back" ? words.again : words.balance,
      overdub: words.overdub,
      request: words.request,
      choice: words.pushed,
      questions: at.path === "back" ? words.accepted : words.lived,
      done: at.path === "back" ? words.accepted : words.lived,
    }[at.step];
    return lines.map((line) => withTrack(line, lesson, at.asked));
  };

  /** One fader: its name, the slider, and the words at its ends. */
  const fader = (props: {
    id: string;
    name: () => JSX.Element;
    level: () => number;
    locked: () => boolean;
    onMove: (db: number) => void;
  }) => (
    <li class={styles.fader}>
      <label for={props.id}>{props.name()}</label>
      <input
        id={props.id}
        type="range"
        min={lesson.fader.minDb}
        max={lesson.fader.maxDb}
        step={lesson.fader.stepDb}
        value={props.level()}
        disabled={props.locked()}
        aria-valuetext={props.level() <= lesson.fader.minDb ? "Off" : `${props.level()} decibels`}
        onInput={(event) => props.onMove(Number(event.currentTarget.value))}
      />
      <span class={styles.ends} aria-hidden="true">
        <span>Off</span>
        <span>Louder</span>
      </span>
    </li>
  );

  /** A track the bounce has freed: a menu of the new parts, and a fader for the one chosen. */
  const freeTrack = (slot: number) => {
    const chosen = () => progress().overdubs[slot] ?? null;
    return (
      <li class={styles.fader}>
        <label for={`part-${slot}`}>Track {slot + 2}</label>
        <select
          id={`part-${slot}`}
          class="text-field"
          disabled={step() !== "overdub"}
          onChange={(event) => {
            const value = event.currentTarget.value;
            save(setOverdub(current, lesson, slot, value === EMPTY ? null : Number(value)));
          }}
        >
          <option value={EMPTY} selected={chosen() === null}>
            Empty
          </option>
          <For each={lesson.extras} keyed={false}>
            {(extra, index) => (
              <option value={index} selected={chosen() === index}>
                {extra().name}
              </option>
            )}
          </For>
        </select>
        <Show when={chosen() !== null}>
          <input
            type="range"
            min={lesson.fader.minDb}
            max={lesson.fader.maxDb}
            step={lesson.fader.stepDb}
            value={progress().overdubLevels[slot]}
            disabled={step() !== "overdub"}
            aria-label={`Level of track ${slot + 2}`}
            aria-valuetext={`${progress().overdubLevels[slot]} decibels`}
            onInput={(event) => save(setOverdubLevel(current, lesson, slot, Number(event.currentTarget.value)))}
          />
          <span class={styles.ends} aria-hidden="true">
            <span>Off</span>
            <span>Louder</span>
          </span>
        </Show>
      </li>
    );
  };

  return (
    <main class="activity">
      <header class="activity-header">
        <h1>{lesson.title}</h1>
        <Show when={debug}>
          <p class="notice">Debug mode. Results made here are marked as test results.</p>
        </Show>
      </header>

      <section class="panel">
        <For each={lesson.intro}>{(paragraph) => <p>{paragraph}</p>}</For>
      </section>

      <section class="panel">
        <h2>The tape machine</h2>
        <div role="status">
          <For each={story()}>{(paragraph) => <p>{paragraph}</p>}</For>
        </div>

        <Show when={status() === "loading"}>
          <p class="hint">Loading the tape…</p>
        </Show>
        <Show when={status() === "failed"}>
          <p class="notice" role="status">
            The tape could not be loaded. It may not be on this site yet. If it should be, check your connection and
            reload the page.
          </p>
        </Show>

        <div class="actions">
          <button class="button primary" type="button" disabled={status() !== "ready"} onClick={togglePlay}>
            {playing() ? "Pause" : "Play"}
          </button>
        </div>
        <div class={styles.tape} aria-hidden="true">
          <div class={styles.played} ref={(element) => (played = element)} />
        </div>

        <ul class={styles.faders}>
          <Show
            when={bounced()}
            fallback={
              <For each={lesson.tracks} keyed={false}>
                {(track, index) =>
                  fader({
                    id: `track-${index}`,
                    name: () => (
                      <>
                        Track {index + 1}: {track().name}
                      </>
                    ),
                    level: () => progress().levels[index] ?? lesson.fader.startDb,
                    locked: () => false,
                    onMove: (db) => save(setFader(current, lesson, index, db)),
                  })
                }
              </For>
            }
          >
            {fader({
              id: "track-one",
              name: () => <>Track 1: {lesson.tracks.map((track) => track.name).join(", ")}</>,
              level: () => progress().trackOne,
              locked: () => step() === "questions" || step() === "done",
              onMove: (db) => save(setTrackOne(current, lesson, db)),
            })}
            <For each={progress().overdubs} keyed={false}>
              {(_, slot) => freeTrack(slot)}
            </For>
          </Show>
        </ul>

        <div class="actions">
          <Show when={step() === "balance"}>
            <button class="button primary" type="button" onClick={() => save(bounce(current, lesson, now()))}>
              Bounce onto track 1
            </button>
          </Show>
          <Show when={step() === "overdub"}>
            <button
              class="button primary"
              type="button"
              disabled={overdubCount(progress()) < lesson.minOverdubs}
              onClick={() => save(present(current, lesson))}
            >
              Play it to the band
            </button>
          </Show>
          <Show when={step() === "choice"}>
            <button class="button" type="button" onClick={() => save(goBack(current, lesson))}>
              Go back to the four tracks
            </button>
            <button class="button" type="button" onClick={() => save(liveWithIt(current))}>
              Live with it
            </button>
          </Show>
        </div>

        <Show when={debug}>
          <p class={styles.debug}>
            step {step()} · bounces {progress().bounces} · the band asks for{" "}
            {lesson.tracks[progress().asked ?? -1]?.name ?? "nothing yet"}
          </p>
          <div class="actions">
            <button
              class="link"
              type="button"
              onClick={() => {
                save(fresh());
                removeStored(storageKey);
                removeStored(ordinaryKey);
              }}
            >
              Clear this lesson
            </button>
          </div>
        </Show>
      </section>

      <Show when={step() === "questions" || step() === "done"}>
        <section class="panel">
          <h2>Two questions</h2>
          <fieldset class={styles.question} disabled={progress().answered}>
            <legend>{withTrack(lesson.question.prompt, lesson, progress().asked)}</legend>
            <For each={lesson.question.options} keyed={false}>
              {(option, index) => (
                <label>
                  <input
                    type="radio"
                    name="bounce-question"
                    checked={(progress().answered ? lesson.question.correct : picked()) === index}
                    onChange={() => setPicked(index)}
                  />{" "}
                  {option()}
                </label>
              )}
            </For>
          </fieldset>
          <Show when={!progress().answered}>
            <div class="actions">
              <button class="button primary" type="button" disabled={picked() === undefined} onClick={giveAnswer}>
                Answer
              </button>
            </div>
          </Show>
          <p role="status">
            <Show when={progress().answered}>{lesson.question.right}</Show>
            <Show when={!progress().answered && progress().tries > 0 && picked() === undefined}>
              {lesson.question.wrong}
            </Show>
          </p>

          <Show when={progress().answered}>
            <label class="field">
              <span>{lesson.written.prompt}</span>
              <textarea
                class={`text-field ${styles.written}`}
                rows="4"
                maxlength={lesson.written.maxChars}
                disabled={step() === "done"}
                value={progress().written}
                onInput={(event) => save(write(current, lesson, event.currentTarget.value))}
              />
            </label>
            <p class="hint">
              {progress().written.length} of {lesson.written.maxChars} characters
            </p>
            <Show when={step() === "questions"}>
              <div class="actions">
                <button
                  class="button primary"
                  type="button"
                  disabled={!canFinish(progress(), lesson)}
                  onClick={() => save(finish(current, lesson, now()))}
                >
                  Finish
                </button>
              </div>
            </Show>
          </Show>

          <Show when={step() === "done"}>
            <For each={lesson.finish}>{(paragraph) => <p>{paragraph}</p>}</For>
          </Show>
          {/* Only a finished bounce is handed in. Offered sooner, the step looked like the end of the activity. */}
          <Show when={step() === "done"}>
            <HandIn linkFor={link} carries="your mix, the path you took and your two answers" />
          </Show>
        </section>
      </Show>
      <RecordingCredit credit={credit()} />
    </main>
  );
}
