/**
 * The lesson builder for the "Feel it" mechanic: six steps that take a teacher
 * from a YouTube link to a student link, a setup link and an assignment code.
 *
 * Nothing is stored on a server. Unfinished work is kept in the browser, and
 * the setup link is the teacher's only saved copy of a finished lesson.
 *
 * As in the mechanic itself, tap timing is handled in plain variables, outside
 * the screen's reactive state, so drawing the screen can never delay a tap.
 */
import { createEffect, createMemo, createSignal, createStore, For, Match, onSettled, Show, Switch } from "solid-js";
import type { JSX } from "@solidjs/web";
import { playClick, unlockAudio } from "../../../foundation/audio";
import { createUrl, playUrl } from "../../../foundation/lesson-link";
import { removeStored, saveStored } from "../../../foundation/storage";
import { listenForTaps } from "../../../foundation/tap-input";
import { createVideo, type Video } from "../../../foundation/video";
import { FeelIt } from "../FeelIt";
import { AGENT_INSTRUCTIONS_PATH, SCHEMA_PATH } from "../schema";
import { tapsNeeded } from "../scoring";
import {
  DEFAULTS,
  FORMAT_VERSION,
  LIMITS,
  minimalSpec,
  specCode,
  specFromJson,
  specFromLink,
  specToLesson,
  specToLink,
  TAP_DEBOUNCE_MS,
  type FeelItSpec,
  type FieldError,
} from "../spec";
import { clockWords, readClock } from "../words";
import {
  blankDraft,
  checkDraft,
  draftFromBody,
  draftFromSpec,
  measureTempo,
  parseVideoId,
  problemsOf,
  STEPS,
  summarizeTempo,
  type BuilderStart,
  type Draft,
  type SavedDraft,
  type Step,
} from "./draft";
import settings from "./builder-settings.json";
import styles from "./Builder.module.css";

/**
 * Unfinished work is kept in two places, so opening a link never replaces a
 * lesson that was started from nothing: one for that lesson, and one for the
 * lesson last opened from a link and changed.
 */
const NEW_LESSON_KEY = "builder:feel-it";
const LINKED_LESSON_KEY = "builder:feel-it:linked";

/** Where unfinished work is kept, for a lesson opened from a link or not. */
export function builderStorageKey(openedFromLink: boolean): string {
  return openedFromLink ? LINKED_LESSON_KEY : NEW_LESSON_KEY;
}

export interface BuilderOptions {
  /** Address of the site's home, used to build the links a teacher shares. */
  siteRoot: string;
}

/** Settings that failed their checks, each under the name the JSON gives it. */
function FailedSettings(props: { errors: readonly FieldError[] }): JSX.Element {
  return (
    <ul class={styles.todo}>
      <For each={props.errors}>
        {(error) => (
          <li>
            <code class="code">{error.field}</code> {error.message}
          </li>
        )}
      </For>
    </ul>
  );
}

type VideoStatus = "none" | "loading" | "ready" | "failed";
/** What the teacher's player is doing: nothing, playing the clip, or a tap-along run. */
type Playing = "no" | "clip" | "tapping";
type FieldEvent = InputEvent & { currentTarget: HTMLInputElement | HTMLTextAreaElement };

const STEP_NAMES: Record<Step, string> = {
  video: "Video",
  clip: "Clip",
  tempo: "Tempo",
  words: "Words",
  try: "Try it",
  share: "Share",
};

const POLL_MS = 40;

/** A link or code with a button that copies it, and the link shown to copy by hand. */
function CopyRow(props: { label: string; value: string; hint: string }): JSX.Element {
  const [state, setState] = createSignal<"idle" | "copied" | "manual">("idle");
  let field!: HTMLInputElement;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(props.value);
      setState("copied");
    } catch {
      // Clipboard access can be refused; the field is there to copy by hand.
      setState("manual");
      field.select();
    }
  };
  return (
    <div class={styles.copyRow}>
      <label class="field">
        <span>{props.label}</span>
        <input
          class="link-field"
          type="text"
          readonly
          value={props.value}
          ref={(element) => (field = element)}
          onFocus={(event) => event.currentTarget.select()}
        />
      </label>
      <p class="hint">{props.hint}</p>
      <div class="actions">
        <button class="button" type="button" onClick={copy}>
          Copy
        </button>
      </div>
      <p class="hint" role="status">
        <Show when={state() === "copied"}>Copied.</Show>
        <Show when={state() === "manual"}>Copying was blocked. The text is selected: copy it by hand.</Show>
      </p>
    </div>
  );
}

export function Builder(start: BuilderStart, options: BuilderOptions): JSX.Element {
  // ----- The lesson being built -----
  const [draft, setDraft] = createStore<Draft>({ ...start.draft });
  /** What the address held after "l=", when this work was opened from a link. */
  const from = start.from;
  const checked = createMemo(() => checkDraft(draft));
  const problems = createMemo(() => problemsOf(checked()));
  const spec = createMemo<FeelItSpec | undefined>(() => {
    const result = checked();
    return result.ok ? result.spec : undefined;
  });
  const link = createMemo(() => {
    const ready = spec();
    return ready ? specToLink(ready) : undefined;
  });
  const code = createMemo(() => {
    const ready = spec();
    return ready ? specCode(ready) : undefined;
  });
  /** The lesson as it was in the link this work was opened from. */
  const opened = start.opened;
  const openedLink = opened ? specToLink(opened) : undefined;
  const openedCode = opened ? specCode(opened) : undefined;
  /** True from the first change, even while the changed lesson is not ready to share. */
  const changedSinceOpened = () => opened !== undefined && link() !== openedLink;

  const set = (key: keyof Draft) => (event: FieldEvent) => {
    const value = event.currentTarget.value;
    setDraft((next) => {
      next[key] = value;
    });
  };

  // Unfinished work is kept in the browser, so a reload loses nothing. Nothing
  // is written until the first change, so only looking at a lesson replaces nothing.
  const asOpened = JSON.stringify({ draft: start.draft, from } satisfies SavedDraft);
  let touched = false;
  createEffect(
    () => JSON.stringify({ draft, from } satisfies SavedDraft),
    (saved) => {
      if (!touched && saved === asOpened) return;
      touched = true;
      saveStored(builderStorageKey(from !== undefined), JSON.parse(saved));
    },
  );

  // ----- Screen state -----
  const [step, setStep] = createSignal<Step>("video");
  const [videoStatus, setVideoStatus] = createSignal<VideoStatus>("none");
  const [playing, setPlaying] = createSignal<Playing>("no");
  const [readings, setReadings] = createSignal<number[]>([]);
  const [tapNote, setTapNote] = createSignal("");
  const [clipNote, setClipNote] = createSignal("");
  const [blocked, setBlocked] = createSignal(false);
  /** Counts tries at loading the video, so "try again" loads the same link again. */
  const [loadTry, setLoadTry] = createSignal(0);
  const [confirmingReset, setConfirmingReset] = createSignal(false);
  const [pastedJson, setPastedJson] = createSignal("");
  const [pasteNote, setPasteNote] = createSignal("");
  const [pasteErrors, setPasteErrors] = createSignal<FieldError[]>([]);

  // ----- The teacher's player, kept out of the reactive system -----
  let video: Video | undefined;
  let videoMount!: HTMLDivElement;
  let pad!: HTMLButtonElement;
  let tapAlongButton: HTMLButtonElement | undefined;
  let tryMount: HTMLDivElement | undefined;
  let stepHeading: HTMLHeadingElement | undefined;
  let poll: ReturnType<typeof setInterval> | undefined;
  let tapping = false;
  let taps: number[] = [];

  const videoId = createMemo(() => parseVideoId(draft.video));
  /** The clip in seconds. NaN where a time is missing or cannot be read. */
  const clip = () => ({ start: readClock(draft.startSec) ?? NaN, stop: readClock(draft.stopSec) ?? NaN });
  const clipReady = () => {
    const { start, stop } = clip();
    return videoStatus() === "ready" && stop > start;
  };

  const stopClip = () => {
    clearInterval(poll);
    poll = undefined;
    tapping = false;
    video?.pause();
    setBlocked(false);
    setPlaying("no");
  };

  const dropVideo = () => {
    stopClip();
    video?.destroy();
    video = undefined;
  };

  // A new link loads its video at once, so a video that refuses to embed is known on step one.
  createEffect(
    () => [videoId(), loadTry()] as const,
    ([id]) => {
      dropVideo();
      setReadings([]);
      setTapNote("");
      setClipNote("");
      if (!id) {
        videoMount.replaceChildren();
        setVideoStatus("none");
        return;
      }
      setVideoStatus("loading");
      let replaced = false;
      const fail = () => {
        if (replaced) return;
        dropVideo();
        videoMount.replaceChildren();
        setVideoStatus("failed");
      };
      createVideo(videoMount, {
        videoId: id,
        title: "The video for this lesson",
        controls: true,
        onBlocked: () => setBlocked(true),
        onState: (state) => {
          // A click on the video moves keyboard focus into it; bring it back for tapping.
          if (state === "playing" && tapping) pad.focus({ preventScroll: true });
        },
        onError: fail,
      })
        .then((player) => {
          if (replaced) {
            player.destroy();
            return;
          }
          video = player;
          setVideoStatus("ready");
        })
        .catch(fail);
      return () => {
        replaced = true;
      };
    },
  );

  /** Puts the player's current position, to a tenth of a second, in a time field. */
  const mark = (key: "startSec" | "stopSec") => {
    if (!video) return;
    const time = clockWords(video.time());
    setDraft((next) => {
      next[key] = time;
    });
  };

  /** Plays the clip from its start and stops it at its stop time. */
  const playClip = (mode: "clip" | "tapping") => {
    const player = video;
    const { start, stop } = clip();
    if (!player || !clipReady()) return;
    const rules = settings.clipPlayer;
    unlockAudio();
    stopClip();
    taps = [];
    setTapNote("");
    setClipNote("");
    setPlaying(mode);
    player.playFrom(start);
    const askedAt = performance.now();
    // The player may still report where it was before the seek, so the clip
    // counts as playing only once the player is inside it.
    let inside = false;
    poll = setInterval(() => {
      const state = player.state();
      const position = player.time();
      if (state === "playing" && position >= start - rules.seekSlackSec && position < stop) {
        inside = true;
        setBlocked(false);
      }
      // Taps count only while the song is sounding, not while it is stalled.
      tapping = inside && mode === "tapping" && state === "playing";
      if (inside && (position >= stop || state === "ended" || state === "paused")) finishClip(mode);
      else if (!inside && state === "ended" && performance.now() - askedAt > rules.giveUpStartingAfterMs) {
        stopClip();
        setClipNote("The clip did not play. Its start time may be after the end of the video.");
      }
    }, POLL_MS);
    if (mode === "tapping") setTimeout(() => pad.focus({ preventScroll: true }), 60);
  };

  /** One button starts a run and stops it, so keyboard focus stays on it throughout. */
  const toggleClip = (mode: "clip" | "tapping") => {
    if (playing() === mode) stopClip();
    else playClip(mode);
  };

  const finishClip = (mode: "clip" | "tapping") => {
    stopClip();
    if (mode !== "tapping") return;
    // The tap pad is about to be hidden, and focus must not be left on it.
    setTimeout(() => tapAlongButton?.focus(), 60);
    const bpm = measureTempo(taps);
    if (bpm === undefined) {
      setTapNote("Not enough steady taps to measure. Tap on every beat until the clip stops.");
      return;
    }
    const next = [...readings(), bpm];
    setReadings(next);
    // The first reading fills an empty tempo field. After that the teacher chooses.
    if (draft.targetBpm.trim() === "") useMeasured(next);
  };

  const useMeasured = (tempos: readonly number[]) => {
    const summary = summarizeTempo(tempos);
    if (!summary) return;
    setDraft((next) => {
      next.targetBpm = String(summary.bpm);
    });
  };

  const onTap = (timeMs: number) => {
    pad.classList.remove("pulse");
    void pad.offsetWidth;
    pad.classList.add("pulse");
    playClick("tap");
    taps.push(timeMs);
  };

  onSettled(() => {
    const stopListening = listenForTaps({ pad, debounceMs: TAP_DEBOUNCE_MS, enabled: () => tapping, onTap });
    return () => {
      stopListening();
      dropVideo();
    };
  });

  // ----- Moving between steps -----

  const go = (next: Step) => {
    stopClip();
    setConfirmingReset(false);
    setStep(next);
    // On "Try it" with a ready lesson, the activity's own first heading takes focus.
    setTimeout(() => {
      const tryHeading = next === "try" ? tryMount?.querySelector<HTMLElement>("h2") : undefined;
      (tryHeading ?? stepHeading)?.focus();
    }, 60);
  };
  const neighbour = (offset: number): Step | undefined => STEPS[STEPS.indexOf(step()) + offset];
  const usesVideo = () => step() === "video" || step() === "clip" || step() === "tempo";
  const stepProblems = () => problems().filter((problem) => problem.step === step());

  const setWholeDraft = (whole: Draft) => {
    setDraft((next) => {
      Object.assign(next, whole);
    });
  };

  /** Fills the builder from a lesson pasted as JSON, and names whatever fails. */
  const fillFromJson = () => {
    const read = specFromJson(pastedJson());
    setPasteErrors(!read.ok && read.reason === "invalid" ? read.errors : []);
    if (read.ok) {
      setWholeDraft(draftFromSpec(read.spec));
      setPasteNote("The builder is filled in from your JSON. Go through the steps to check and try the lesson.");
    } else if (read.reason === "invalid") {
      setWholeDraft(draftFromBody(read.body));
      setPasteNote("What could be read is filled in. These settings need fixing, here or in the steps:");
    } else if (read.reason === "version") {
      setPasteNote("This JSON is for a version of the lesson format that this site does not have.");
    } else {
      setPasteNote(read.reason === "missing" ? "Paste the JSON first." : "This is not JSON, or not a lesson in { }.");
    }
  };

  /** Throws away the changes made since the lesson was opened from its link. */
  const backToOpened = () => {
    if (opened) setWholeDraft(draftFromSpec(opened));
  };

  const startOver = () => {
    if (from === undefined) {
      setWholeDraft(blankDraft());
      go("video");
      return;
    }
    // A lesson opened from a link is closed, not cleared: the link still holds
    // it. The builder opens again without the link, on a lesson started from nothing.
    removeStored(builderStorageKey(true));
    history.replaceState(null, "", location.pathname + location.search);
    location.reload();
  };

  // ----- Screen -----

  const measured = () => summarizeTempo(readings());
  const tapsAlone = () => {
    const ready = spec();
    return ready ? tapsNeeded(ready.take) : undefined;
  };
  const heading = (text: string) => (
    <h2 tabindex="-1" ref={(element) => (stepHeading = element)}>
      {text}
    </h2>
  );
  const todo = () => (
    <Show when={stepProblems().length > 0}>
      <p class="hint">Still to do on this step:</p>
      <ul class={["hint", styles.todo]}>
        <For each={stepProblems()}>{(problem) => <li>{problem.words}</li>}</For>
      </ul>
    </Show>
  );
  const changedNotice = () => (
    <Show when={changedSinceOpened()}>
      <div class="notice" role="status">
        <p>
          You have changed this lesson since it was opened from its link.{" "}
          <Show when={code()} fallback="When it is ready, it will have a new assignment code and a new student link.">
            It now has a new assignment code, <strong>{code()}</strong>
            <Show when={openedCode}>
              {" "}
              in place of <strong>{openedCode}</strong>
            </Show>
            , and a new student link.
          </Show>{" "}
          Students who use the old link will hand in results with the old code.
        </p>
        <Show when={opened}>
          <button class="link" type="button" onClick={backToOpened}>
            Undo the changes and go back to the lesson as it was opened
          </button>
        </Show>
      </div>
    </Show>
  );
  const notReady = () => (
    <>
      <p>The lesson is not ready yet. These need fixing first:</p>
      <ul class={styles.todo}>
        <For each={problems()}>
          {(problem) => (
            <li>
              {problem.words}{" "}
              <button class="link" type="button" onClick={() => go(problem.step)}>
                Go to {STEP_NAMES[problem.step]}
              </button>
            </li>
          )}
        </For>
      </ul>
    </>
  );

  return (
    <>
      <header class={["activity", styles.top]}>
        <p class="eyebrow">Lesson builder</p>
        <h1>Make your own lesson</h1>
        <Show when={start.unreadable}>
          <p class="notice" role="status">
            The lesson in this link could not be read, so the builder has opened without it.
          </p>
        </Show>
        <Show when={spec() === undefined ? start.linkErrors : undefined}>
          {(errors) => (
            <div class="notice" role="status">
              <p>
                The lesson in this link has settings that need fixing. What could be read is filled in. Fix these
                in the steps below. A setting that no step shows is left out of the lesson the builder makes.
              </p>
              <FailedSettings errors={errors()} />
            </div>
          )}
        </Show>
        {changedNotice()}
        <nav aria-label="Steps">
          <ol class={styles.steps}>
            <For each={STEPS}>
              {(name, index) => (
                <li>
                  <button
                    class={styles.step}
                    type="button"
                    aria-current={step() === name ? "step" : undefined}
                    onClick={() => go(name)}
                  >
                    {index() + 1}. {STEP_NAMES[name]}
                  </button>
                </li>
              )}
            </For>
          </ol>
        </nav>
      </header>

      <main class={["activity", styles.middle]} hidden={step() === "try" && spec() !== undefined}>
        <section class="song" aria-label="The video" hidden={!usesVideo() || videoStatus() === "none"}>
          <div class="song-frame" ref={(element) => (videoMount = element)} />
          <Show when={videoStatus() === "loading"}>
            <p class="hint">Loading the video…</p>
          </Show>
          <Show when={blocked()}>
            <p class="notice" role="status">
              Press play on the video to start it.
            </p>
          </Show>
        </section>
        <Show when={usesVideo() && videoStatus() === "failed"}>
          <p class="notice" role="status">
            This video cannot be played here. It may not exist, its owner may not allow it to be embedded in other
            sites, or it may not have loaded.{" "}
            <button class="link" type="button" onClick={() => setLoadTry((count) => count + 1)}>
              Try again
            </button>{" "}
            or choose another video.
          </p>
        </Show>

        <Switch>
          <Match when={step() === "video"}>
            <section class="panel">
              {heading("Choose the video")}
              <label class="field">
                <span>YouTube link</span>
                <input
                  class="text-field"
                  type="url"
                  inputmode="url"
                  autocomplete="off"
                  spellcheck="false"
                  placeholder="https://www.youtube.com/watch?v=…"
                  value={draft.video}
                  onInput={set("video")}
                />
              </label>
              <p class="hint">
                Paste the link to the song on YouTube. An official upload is the safest choice: an unofficial one can
                disappear in the middle of a term, and the lesson stops working when it does.
              </p>
              <Show when={videoStatus() === "ready"}>
                <p role="status">The video plays here, so students can use it.</p>
              </Show>
              {todo()}

              <details class={styles.advanced}>
                <summary>Have the lesson as JSON? Paste it here</summary>
                <p class="hint">
                  For a lesson written by an AI agent or by hand. The format is described in the{" "}
                  <a href={options.siteRoot + AGENT_INSTRUCTIONS_PATH}>instructions for agents</a> and the{" "}
                  <a href={options.siteRoot + SCHEMA_PATH}>lesson schema</a>.
                </p>
                <label class="field">
                  <span>Lesson JSON</span>
                  <textarea
                    class={["text-field", styles.json]}
                    rows="8"
                    spellcheck="false"
                    autocomplete="off"
                    value={pastedJson()}
                    onInput={(event) => setPastedJson(event.currentTarget.value)}
                  />
                </label>
                <div class="actions">
                  <button class="button" type="button" onClick={fillFromJson}>
                    Fill in the builder from this JSON
                  </button>
                </div>
                <div role="status">
                  <p class="hint">{pasteNote()}</p>
                  <Show when={pasteErrors().length > 0}>
                    <FailedSettings errors={pasteErrors()} />
                  </Show>
                </div>
              </details>
            </section>
          </Match>

          <Match when={step() === "clip"}>
            <section class="panel">
              {heading("Set the clip")}
              <p>
                Students hear the video from the start time to the stop time, then keep tapping alone. Play the video,
                and mark each time as it goes by. You can also type a time in minutes and seconds, such as 1:05.
              </p>
              <div class={styles.row}>
                <div class={styles.grow}>
                  <label class="field">
                    <span>Start time</span>
                    <input
                      class="text-field short"
                      type="text"
                      autocomplete="off"
                      placeholder="0:00"
                      value={draft.startSec}
                      onInput={set("startSec")}
                    />
                  </label>
                  <button class="button" type="button" disabled={videoStatus() !== "ready"} onClick={() => mark("startSec")}>
                    Mark start
                  </button>
                </div>
                <div class={styles.grow}>
                  <label class="field">
                    <span>Stop time</span>
                    <input
                      class="text-field short"
                      type="text"
                      autocomplete="off"
                      placeholder="0:00"
                      value={draft.stopSec}
                      onInput={set("stopSec")}
                    />
                  </label>
                  <button class="button" type="button" disabled={videoStatus() !== "ready"} onClick={() => mark("stopSec")}>
                    Mark stop
                  </button>
                </div>
              </div>
              <Show when={clipReady()}>
                <p>
                  The clip runs from {clockWords(clip().start)} to {clockWords(clip().stop)}.
                </p>
              </Show>
              <div class="actions">
                <button
                  class={["button", { primary: playing() !== "clip" }]}
                  type="button"
                  disabled={!clipReady()}
                  onClick={() => toggleClip("clip")}
                >
                  {playing() === "clip" ? "Stop" : "Play the clip"}
                </button>
              </div>
              <p class="hint" role="status">
                {clipNote()}
              </p>
              <p class="hint">
                The clip must run at least {LIMITS.clipMinSec} seconds. A few bars are enough to find the tempo.
              </p>
              {todo()}
            </section>
          </Match>

          <Match when={step() === "tempo"}>
            <section class="panel">
              {heading("Set the tempo")}
              <p>
                Tap along with the clip to measure its tempo. Tap with any letter key, or the tap pad. Do it a few
                times: the readings should agree.
              </p>
              <div class="actions">
                <button
                  class={["button", { primary: playing() !== "tapping" }]}
                  type="button"
                  disabled={!clipReady()}
                  ref={(element) => (tapAlongButton = element)}
                  onClick={() => toggleClip("tapping")}
                >
                  {playing() === "tapping" ? "Stop" : "Tap along with the clip"}
                </button>
              </div>
              <Show when={!clipReady()}>
                <p class="hint">Choose the video and set the clip first.</p>
              </Show>
              <p class="hint" role="status">
                {tapNote() || clipNote()}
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
                      <For each={readings()}>{(bpm) => <li>{bpm.toFixed(1)}</li>}</For>
                    </ol>
                    <div class="actions">
                      <button class="button" type="button" onClick={() => useMeasured(readings())}>
                        Use {summary().bpm}
                      </button>
                      <button class="link" type="button" onClick={() => setReadings([])}>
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
                  value={draft.targetBpm}
                  onInput={set("targetBpm")}
                />
              </label>
              <div class={styles.row}>
                <label class="field">
                  <span>Beats in a bar</span>
                  <input
                    class="text-field short"
                    type="text"
                    inputmode="numeric"
                    value={draft.beatsPerBar}
                    onInput={set("beatsPerBar")}
                  />
                </label>
                <label class="field">
                  <span>Bars tapped alone</span>
                  <input class="text-field short" type="text" inputmode="numeric" value={draft.bars} onInput={set("bars")} />
                </label>
              </div>
              <Show when={tapsAlone()}>
                <p>Students tap {tapsAlone()} beats alone.</p>
              </Show>
              <p class="hint">
                The tempo is the beat the student taps. In 12/8, for example, choose 4 slow beats in a bar or 12 fast
                ones, and set the tempo to match. Students may tap at most {LIMITS.scoredTapsMax} beats alone.
              </p>
              {todo()}
            </section>
          </Match>

          <Match when={step() === "words"}>
            <section class="panel">
              {heading("Write the words")}
              <label class="field">
                <span>Title</span>
                <input
                  class="text-field"
                  type="text"
                  maxlength={LIMITS.titleChars}
                  value={draft.title}
                  onInput={set("title")}
                />
              </label>
              <label class="field">
                <span>Intro, one paragraph per line</span>
                <textarea
                  class="text-field"
                  rows="5"
                  maxlength={LIMITS.introChars + LIMITS.introParagraphs}
                  placeholder={DEFAULTS.intro.join("\n")}
                  value={draft.intro}
                  onInput={set("intro")}
                />
              </label>
              <p class="hint">
                Leave the intro empty to use these words: "{DEFAULTS.intro.join(" ")}" Students see plain text: links
                and formatting are not kept. At most {LIMITS.introChars} characters in {LIMITS.introParagraphs}{" "}
                paragraphs.
              </p>
              <Show when={tapsAlone()}>
                <p>Students tap {tapsAlone()} beats alone.</p>
              </Show>

              <details class={styles.advanced}>
                <summary>Advanced: how a take is passed</summary>
                <p class="hint">
                  These start at the values of this site's own lesson. A take passes when its tempo is within the pass
                  mark and it is rated Steady.
                </p>
                <label class="field">
                  <span>Tempo pass mark: within this percentage of the target</span>
                  <input
                    class="text-field short"
                    type="text"
                    inputmode="decimal"
                    value={draft.passWithinPct}
                    onInput={set("passWithinPct")}
                  />
                </label>
                <label class="field">
                  <span>Steady: tap-to-tap variation under this percentage</span>
                  <input
                    class="text-field short"
                    type="text"
                    inputmode="decimal"
                    value={draft.steadyUnderPct}
                    onInput={set("steadyUnderPct")}
                  />
                </label>
                <label class="field">
                  <span>Wobbly: variation under this percentage. Above it is Inconsistent</span>
                  <input
                    class="text-field short"
                    type="text"
                    inputmode="decimal"
                    value={draft.wobblyUnderPct}
                    onInput={set("wobblyUnderPct")}
                  />
                </label>
              </details>
              {todo()}
            </section>
          </Match>

          <Match when={step() === "try"}>
            <section class="panel">
              {heading("Try it")}
              {notReady()}
            </section>
          </Match>

          <Match when={step() === "share"}>
            <section class="panel">
              {heading("Share the lesson")}
              <Show when={link()} fallback={notReady()}>
                {(encoded) => (
                  <>
                    {changedNotice()}
                    <p>Keep all three of these. Nothing is saved on this site.</p>
                    <CopyRow
                      label="Student link"
                      value={playUrl(encoded(), options.siteRoot)}
                      hint="Give this to your students. It opens the lesson."
                    />
                    <CopyRow
                      label="Setup link"
                      value={createUrl(encoded(), options.siteRoot)}
                      hint="This reopens the lesson in the builder. It is your only saved copy, so keep it somewhere safe."
                    />
                    <div class={styles.copyRow}>
                      <p>
                        <strong>Assignment code</strong>
                      </p>
                      <p class={["code", styles.bigCode]}>{code()}</p>
                      <p class="hint">
                        Every result from this lesson shows this code. A result with a different code came from a
                        lesson with different settings. Changing anything here makes a new code and a new student
                        link.
                      </p>
                    </div>
                    <div class="actions">
                      <a class="button" href={playUrl(encoded(), options.siteRoot)} target="_blank" rel="noopener">
                        Open the student page
                      </a>
                    </div>
                  </>
                )}
              </Show>
            </section>
          </Match>
        </Switch>

        <div hidden={playing() !== "tapping"}>
          <button class="tap-pad" type="button" ref={(element) => (pad = element)}>
            Tap
          </button>
        </div>
      </main>

      {/* The real activity, with the lesson as it stands. A changed lesson starts it afresh. */}
      <div ref={(element) => (tryMount = element)}>
        <Show when={step() === "try" ? link() : undefined} keyed>
          {(encoded) => {
            const linked = specFromLink(encoded);
            if (!linked.ok) return undefined;
            return FeelIt(specToLesson(linked.spec), {
              debug: false,
              test: true,
              siteRoot: options.siteRoot,
              notice: "You are trying out your lesson. Results made here are marked as test results.",
              settings: minimalSpec(linked.spec),
            });
          }}
        </Show>
      </div>

      <footer class={["activity", styles.bottom]}>
        <div class="actions">
          <Show when={neighbour(-1)}>
            {(previous) => (
              <button class="button" type="button" onClick={() => go(previous())}>
                Back: {STEP_NAMES[previous()]}
              </button>
            )}
          </Show>
          <Show when={neighbour(1)}>
            {(next) => (
              <button class="button primary" type="button" onClick={() => go(next())}>
                Next: {STEP_NAMES[next()]}
              </button>
            )}
          </Show>
        </div>
        <p class="hint">
          <Show
            when={confirmingReset()}
            fallback={
              <button class="link" type="button" onClick={() => setConfirmingReset(true)}>
                Start a new lesson
              </button>
            }
          >
            <Show
              when={from === undefined}
              fallback="This closes the lesson and drops any changes you have not shared. Its link still opens it as it was."
            >
              This clears everything typed here.
            </Show>{" "}
            <button class="link" type="button" onClick={startOver}>
              {from === undefined ? "Clear it and start a new lesson" : "Close it and start a new lesson"}
            </button>{" "}
            <button class="link" type="button" onClick={() => setConfirmingReset(false)}>
              Keep this lesson
            </button>
          </Show>
        </p>
        <p class="hint">
          Your work is kept in this browser until you start a new lesson. Lesson format version {FORMAT_VERSION}.
        </p>
      </footer>
    </>
  );
}
