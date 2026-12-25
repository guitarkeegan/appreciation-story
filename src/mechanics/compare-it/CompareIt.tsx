/**
 * The "Compare it" mechanic: the student hears one thing two ways and works
 * on the difference. Here they switch between a target mix and their own, and
 * move faders until the two agree. A check marks each track right or not yet
 * and never says which way to move.
 *
 * Everything about a particular lesson comes from its data file: the
 * recording, the tracks, the targets and the words on screen. This file names
 * no instrument and no song.
 */
import { createSignal, For, onSettled, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import { HandIn } from "../../components/HandIn";
import { RecordingCredit } from "../../components/RecordingCredit";
import { audioContext, unlockAudio } from "../../foundation/audio";
import type { CompareItLesson } from "../../foundation/lesson";
import { newAttemptCode, resultUrl } from "../../foundation/result-link";
import {
  createStemMixer,
  creditOf,
  loadStems,
  stemSetUrl,
  type LoadedStems,
  type StemCredit,
  type StemMixer,
} from "../../foundation/stems";
import { lessonKey, loadStored, removeStored, saveStored } from "../../foundation/storage";
import type { ScreenOptions } from "../mechanic";
import {
  fitsLesson,
  heardLevels,
  inFaderOrder,
  judge,
  lockedOf,
  newProgress,
  nextRound,
  recordCheck,
  roundsMatched,
  setLevel,
  totalChecks,
  type MixProgress,
} from "./matching";
import { toEnvelope } from "./result";
import styles from "./CompareIt.module.css";

type Mix = "target" | "mine";
type StemsStatus = "loading" | "ready" | "failed";

/** The key that flips between the two mixes. It is under the left hand, so the right can stay on the arrow keys. */
const SWITCH_KEY = "f";

/** How often the bar that shows the position is redrawn. */
const WATCH_MS = 100;

export function CompareIt(lesson: CompareItLesson, options: ScreenOptions): JSX.Element {
  const debug = options.mode === "debug";
  // The key leaves out the lesson's version, so a corrected target does not
  // hand a student a second first check.
  /** The ordinary page's saved copy. Debug mode keeps its own, and its clear button removes both. */
  const ordinaryKey = lessonKey("mix", lesson.id);
  const storageKey = debug ? lessonKey("mix", lesson.id, "debug") : ordinaryKey;
  const fresh = () => newProgress(newAttemptCode(), lesson);
  const stored = loadStored<MixProgress>(storageKey);

  // A signal read straight after it is written still gives the old value, so
  // the latest progress is also kept in a plain variable for the handlers.
  let current: MixProgress = fitsLesson(stored, lesson) ? stored : fresh();

  // ----- Screen state -----
  const [progress, setProgress] = createSignal<MixProgress>(current);
  const [status, setStatus] = createSignal<StemsStatus>("loading");
  const [playing, setPlaying] = createSignal(false);
  const [heard, setHeard] = createSignal<Mix>("target");
  const [credit, setCredit] = createSignal<StemCredit>();

  const round = () => progress().rounds[progress().round]!;
  const asked = () => lesson.rounds[progress().round]!;
  const lastRound = () => progress().round === lesson.rounds.length - 1;
  const finished = () => roundsMatched(progress()) === lesson.rounds.length;

  let stems: LoadedStems | undefined;
  let mixer: StemMixer | undefined;
  let played: HTMLDivElement | undefined;

  const save = (next: MixProgress) => {
    current = next;
    saveStored(storageKey, next);
    setProgress(next);
  };

  // ----- Sound -----

  /** Gives the mixer the two mixes of the round the student is on. */
  const setMixes = () => {
    mixer?.setLevels("target", inFaderOrder(lesson, lesson.rounds[current.round]!.target));
    mixer?.setLevels("mine", heardLevels(lesson, current.rounds[current.round]!.levels));
  };

  const hear = (mix: Mix) => {
    setHeard(mix);
    mixer?.hear(mix);
  };

  /** The fader that had the keyboard when the faders were last hidden. */
  let left: HTMLElement | undefined;

  /** Flips the mix from the keyboard, and hands the keyboard back to the fader it was on. */
  const onKey = (event: KeyboardEvent) => {
    if (event.key.toLowerCase() !== SWITCH_KEY || event.repeat) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const at = document.activeElement;
    // The letter belongs to whatever is being typed, such as the student's name.
    if (at instanceof HTMLTextAreaElement || (at instanceof HTMLInputElement && at.type !== "range")) return;
    event.preventDefault();
    if (heard() === "mine") {
      left = at instanceof HTMLInputElement ? at : undefined;
      hear("target");
      return;
    }
    hear("mine");
    const back = left;
    // The faders are shown again on the next frame, and a hidden one cannot take the keyboard.
    requestAnimationFrame(() => back?.focus());
  };

  const togglePlay = () => {
    if (!stems) return;
    if (!mixer) {
      // The sound system starts on the first press, as browsers require.
      unlockAudio();
      const context = audioContext();
      if (!context) {
        setStatus("failed");
        return;
      }
      mixer = createStemMixer(context, stems, { mixes: ["target", "mine"], evenLoudness: lesson.evenLoudness });
      setMixes();
      mixer.hear(heard());
    }
    if (mixer.playing()) mixer.pause();
    else mixer.play();
    setPlaying(mixer.playing());
  };

  onSettled(() => {
    let disposed = false;
    loadStems(
      stemSetUrl(lesson.stems, import.meta.env.BASE_URL, location.href),
      lesson.tracks.map((track) => track.id),
    ).then(
      (loaded) => {
        if (disposed) return;
        stems = loaded;
        setCredit(creditOf(loaded.set));
        setStatus("ready");
      },
      () => disposed || setStatus("failed"),
    );
    window.addEventListener("keydown", onKey);
    // The bar is written to directly: nothing else on screen follows the position.
    const timer = setInterval(() => {
      if (!mixer || !played) return;
      played.style.width = `${(mixer.time() / mixer.duration()) * 100}%`;
    }, WATCH_MS);
    return () => {
      disposed = true;
      window.removeEventListener("keydown", onKey);
      clearInterval(timer);
      mixer?.destroy();
    };
  });

  // ----- The student's moves -----

  const move = (track: number, db: number) => {
    save(setLevel(current, lesson, track, db));
    setMixes();
    // A fader changes the student's own mix, so that is the one to hear.
    if (heard() !== "mine") hear("mine");
  };

  const check = () => {
    save(recordCheck(current, lesson, Math.floor(Date.now() / 1000)));
    // The marks are on the student's faders, which show only with their own mix.
    if (heard() !== "mine") hear("mine");
  };

  const toNextRound = () => {
    save(nextRound(current));
    setMixes();
  };

  /** Empty until there is a first check and a name. */
  const link = (name: string) => {
    const envelope = toEnvelope(lesson, progress(), debug, name);
    return envelope ? resultUrl(envelope, options.siteRoot) : "";
  };

  // ----- Screen -----

  const markOf = (track: number) => {
    const mark = round().marks[track];
    if (mark == null) return undefined;
    return mark ? "right" : "wrong";
  };
  const locked = () => lockedOf(lesson, progress().round);
  const open = () => locked().filter((held) => !held).length;
  /** How many of the faders the student can move were right at the latest check. */
  const openRight = () => round().marks.filter((mark, track) => mark === true && !locked()[track]).length;
  const errorOf = (track: number) => judge(lesson, progress().round, round().levels).errors[track] ?? 0;
  const faderId = (track: number) => `fader-${track}`;

  return (
    <main class="activity">
      <header class="activity-header">
        <h1>{lesson.title}</h1>
        <Show when={debug}>
          <p class="notice">Debug mode. The targets are shown, and results made here are marked as test results.</p>
        </Show>
      </header>

      <section class="panel">
        <For each={lesson.intro}>{(paragraph) => <p>{paragraph}</p>}</For>
      </section>

      <section class="panel">
        <h2>
          Round {progress().round + 1} of {lesson.rounds.length}
        </h2>
        <p>{asked().prompt}</p>

        <Show when={status() === "loading"}>
          <p class="hint">Loading the recording…</p>
        </Show>
        <Show when={status() === "failed"}>
          <p class="notice" role="status">
            The recording could not be loaded. It may not be on this site yet. If it should be, check your connection
            and reload the page.
          </p>
        </Show>

        <div class={styles.transport}>
          <button class="button primary" type="button" disabled={status() !== "ready"} onClick={togglePlay}>
            {playing() ? "Pause" : "Play"}
          </button>
          <div class={styles.switch} role="group" aria-label="The mix you hear">
            <button
              class="button"
              type="button"
              aria-pressed={heard() === "target" ? "true" : "false"}
              onClick={() => hear("target")}
            >
              {lesson.mixNames.target}
            </button>
            <button
              class="button"
              type="button"
              aria-pressed={heard() === "mine" ? "true" : "false"}
              onClick={() => hear("mine")}
            >
              {lesson.mixNames.mine}
            </button>
          </div>
        </div>
        <p class={`hint ${styles.keys}`}>
          Press <kbd>{SWITCH_KEY.toUpperCase()}</kbd> to flip between the two mixes.
        </p>
        <div class={styles.tape} aria-hidden="true">
          <div class={styles.played} ref={(element) => (played = element)} />
        </div>

        {/* The faders belong to the student's mix. Shown with the producer's, they would look like its levels. */}
        <div class={styles.desk}>
          <Show when={heard() === "target"}>
            <p class={`hint ${styles.away}`}>
              The faders are for your own mix. Choose “{lesson.mixNames.mine}” to move them.
            </p>
          </Show>
          <ul class={styles.faders} data-away={heard() === "target" ? "" : undefined}>
            <For each={lesson.tracks} keyed={false}>
              {(track, index) => (
                <li class={styles.fader}>
                  <label for={faderId(index)}>{track().name}</label>
                  <Show when={locked()[index]}>
                    <span class={styles.set}>Already right</span>
                  </Show>
                  <span class="mark" data-mark={locked()[index] ? undefined : markOf(index)} hidden={locked()[index]}>
                    <Show when={markOf(index) === "right"}>
                      <span aria-hidden="true">✓ </span>Right
                    </Show>
                    <Show when={markOf(index) === "wrong"}>
                      <span aria-hidden="true">✕ </span>Not yet
                    </Show>
                  </span>
                  {/* A locked fader is not on the page: its place would give the level away to a later round. */}
                  <Show when={!locked()[index]}>
                    <input
                      id={faderId(index)}
                      type="range"
                      min={lesson.fader.minDb}
                      max={lesson.fader.maxDb}
                      step={lesson.fader.stepDb}
                      value={round().levels[index]}
                      disabled={round().complete}
                      aria-valuetext={
                        round().levels[index]! <= lesson.fader.minDb ? "Off" : `${round().levels[index]} decibels`
                      }
                      onInput={(event) => move(index, Number(event.currentTarget.value))}
                    />
                    <span class={styles.ends} aria-hidden="true">
                      <span>Off</span>
                      <span>Louder</span>
                    </span>
                  </Show>
                  <Show when={debug}>
                    <p class={styles.debug}>
                      at {round().levels[index]} dB · target {asked().target[track().id]} dB · off by{" "}
                      {errorOf(index).toFixed(1)} dB
                    </p>
                  </Show>
                </li>
              )}
            </For>
          </ul>
        </div>

        <p role="status">
          <Show when={round().complete}>
            <strong>Matched.</strong> Your mix and {lesson.mixNames.target.toLowerCase()} agree.
          </Show>
          <Show when={!round().complete && round().checks > 0}>
            <strong>
              {openRight()} of {open()} match.
            </strong>{" "}
            Move what is marked “Not yet”, then check again.
          </Show>
        </p>
        <div class="actions">
          <Show when={!round().complete}>
            <button class="button primary" type="button" onClick={check}>
              Check
            </button>
          </Show>
          <Show when={round().complete && !lastRound()}>
            <button class="button primary" type="button" onClick={toNextRound}>
              Next round
            </button>
          </Show>
        </div>
        <p class="hint">
          <Show
            when={round().checks > 0}
            fallback="A check shows which tracks match. It does not say which way to move the others."
          >
            Checks in this round: {round().checks}
          </Show>
        </p>
        <Show when={debug}>
          <div class="actions">
            <button
              class="link"
              type="button"
              onClick={() => inFaderOrder(lesson, asked().target).forEach((level, track) => move(track, level))}
            >
              Set the faders to the target
            </button>
            <button
              class="link"
              type="button"
              onClick={() => {
                removeStored(storageKey);
                removeStored(ordinaryKey);
                current = fresh();
                setProgress(current);
                setMixes();
              }}
            >
              Clear this lesson
            </button>
          </div>
        </Show>
        <Show when={finished()}>
          <For each={lesson.finish}>{(paragraph) => <p>{paragraph}</p>}</For>
        </Show>
        <Show when={totalChecks(progress()) > 0}>
          <HandIn
            linkFor={link}
            carries={
              finished()
                ? "your first check of each round and how many checks each took"
                : "your first checks and how far you have got. You can hand it in now, or keep going first"
            }
          />
        </Show>
      </section>
      <RecordingCredit credit={credit()} />
    </main>
  );
}
