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
import { saveStored } from "../../../foundation/storage";
import { listenForTaps } from "../../../foundation/tap-input";
import { createVideo, type Video } from "../../../foundation/video";
import { FeelIt } from "../FeelIt";
import { tapsNeeded } from "../scoring";
import {
  DEFAULTS,
  FORMAT_VERSION,
  LIMITS,
  minimalSpec,
  specCode,
  specFromLink,
  specToLesson,
  specToLink,
  TAP_DEBOUNCE_MS,
  type FeelItSpec,
} from "../spec";
import { clockWords } from "../words";
import {
  blankDraft,
  checkDraft,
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
import styles from "./Builder.module.css";

export const BUILDER_STORAGE_KEY = "builder:feel-it";

export interface BuilderOptions {
  /** Address of the site's home, used to build the links a teacher shares. */
  siteRoot: string;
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
/** A clip is "playing" once the player is inside it, allowing for a seek that lands a little early. */
const SEEK_SLACK_SEC = 0.5;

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
  /** The setup link this work started from. Cleared by "start a new lesson". */
  const [from, setFrom] = createSignal(start.from);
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
  /** The code of the lesson as it was shared, when this work started from a setup link. */
  const sharedCode = createMemo(() => {
    const linked = specFromLink(from() ?? null);
    return linked.ok ? specCode(linked.spec) : undefined;
  });
  const codeChanged = () => sharedCode() !== undefined && code() !== undefined && code() !== sharedCode();

  const set = (key: keyof Draft) => (event: FieldEvent) => {
    const value = event.currentTarget.value;
    setDraft((next) => {
      next[key] = value;
    });
  };

  // Unfinished work is kept in the browser, so a reload loses nothing.
  createEffect(
    () => JSON.stringify({ draft, from: from() } satisfies SavedDraft),
    (saved) => saveStored(BUILDER_STORAGE_KEY, JSON.parse(saved)),
  );

  // ----- Screen state -----
  const [step, setStep] = createSignal<Step>("video");
  const [videoStatus, setVideoStatus] = createSignal<VideoStatus>("none");
  const [playing, setPlaying] = createSignal<Playing>("no");
  const [readings, setReadings] = createSignal<number[]>([]);
  const [tapNote, setTapNote] = createSignal("");
  const [confirmingReset, setConfirmingReset] = createSignal(false);

  // ----- The teacher's player, kept out of the reactive system -----
  let video: Video | undefined;
  let videoMount!: HTMLDivElement;
  let pad!: HTMLButtonElement;
  let stepHeading: HTMLHeadingElement | undefined;
  let poll: ReturnType<typeof setInterval> | undefined;
  let tapping = false;
  let taps: number[] = [];

  const videoId = createMemo(() => parseVideoId(draft.video));
  const clip = () => ({ start: Number(draft.startSec), stop: Number(draft.stopSec) });
  const clipReady = () => {
    const { start, stop } = clip();
    return videoStatus() === "ready" && draft.stopSec.trim() !== "" && Number.isFinite(start) && stop > start;
  };

  const stopClip = () => {
    clearInterval(poll);
    poll = undefined;
    tapping = false;
    video?.pause();
    setPlaying("no");
  };

  const dropVideo = () => {
    stopClip();
    video?.destroy();
    video = undefined;
  };

  // A new link loads its video at once, so a video that refuses to embed is known on step one.
  createEffect(
    () => videoId(),
    (id) => {
      dropVideo();
      setReadings([]);
      setTapNote("");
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
        setVideoStatus("failed");
      };
      createVideo(videoMount, {
        videoId: id,
        title: "The video for this lesson",
        controls: true,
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
    const seconds = String(Math.round(video.time() * 10) / 10);
    setDraft((next) => {
      next[key] = seconds;
    });
  };

  /** Plays the clip from its start and stops it at its stop time. */
  const playClip = (mode: "clip" | "tapping") => {
    const player = video;
    const { start, stop } = clip();
    if (!player || !clipReady()) return;
    unlockAudio();
    stopClip();
    taps = [];
    setTapNote("");
    setPlaying(mode);
    player.playFrom(start);
    // The player may still report where it was before the seek, so the clip
    // counts as playing only once the player is inside it.
    let inside = false;
    poll = setInterval(() => {
      const state = player.state();
      const position = player.time();
      if (state === "playing" && position >= start - SEEK_SLACK_SEC && position < stop) {
        inside = true;
        tapping = mode === "tapping";
      }
      if (inside && (position >= stop || state === "ended" || state === "paused")) finishClip(mode);
    }, POLL_MS);
    if (mode === "tapping") setTimeout(() => pad.focus({ preventScroll: true }), 60);
  };

  const finishClip = (mode: "clip" | "tapping") => {
    stopClip();
    if (mode !== "tapping") return;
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

  const useMeasured = (from: readonly number[]) => {
    const summary = summarizeTempo(from);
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
    setTimeout(() => stepHeading?.focus(), 60);
  };
  const neighbour = (offset: number): Step | undefined => STEPS[STEPS.indexOf(step()) + offset];
  const usesVideo = () => step() === "video" || step() === "clip" || step() === "tempo";
  const stepProblems = () => problems().filter((problem) => problem.step === step());

  const startOver = () => {
    const blank = blankDraft();
    setDraft((next) => {
      Object.assign(next, blank);
    });
    setFrom(undefined);
    // The setup link is still in the address, and a reload would open it again.
    history.replaceState(null, "", location.pathname + location.search);
    go("video");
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
        <Show when={codeChanged()}>
          <p class="notice" role="status">
            You have changed a lesson that was already shared. It now has a new assignment code,{" "}
            <strong>{code()}</strong>, in place of <strong>{sharedCode()}</strong>, and a new student link. Students
            who use the old link will hand in results with the old code.
          </p>
        </Show>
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
        </section>
        <Show when={usesVideo() && videoStatus() === "failed"}>
          <p class="notice" role="status">
            This video cannot be played here. It may not exist, or its owner may not allow it to be embedded in
            other sites. Choose another video.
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
            </section>
          </Match>

          <Match when={step() === "clip"}>
            <section class="panel">
              {heading("Set the clip")}
              <p>
                Students hear the video from the start time to the stop time, then keep tapping alone. Play the video,
                and mark each time as it goes by. You can also type the times.
              </p>
              <div class={styles.row}>
                <div class={styles.grow}>
                  <label class="field">
                    <span>Start, in seconds</span>
                    <input
                      class="text-field short"
                      type="text"
                      inputmode="decimal"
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
                    <span>Stop, in seconds</span>
                    <input
                      class="text-field short"
                      type="text"
                      inputmode="decimal"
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
                <Show
                  when={playing() === "clip"}
                  fallback={
                    <button class="button primary" type="button" disabled={!clipReady()} onClick={() => playClip("clip")}>
                      Play the clip
                    </button>
                  }
                >
                  <button class="button" type="button" onClick={stopClip}>
                    Stop
                  </button>
                </Show>
              </div>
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
                <Show
                  when={playing() === "tapping"}
                  fallback={
                    <button class="button primary" type="button" disabled={!clipReady()} onClick={() => playClip("tapping")}>
                      Tap along with the clip
                    </button>
                  }
                >
                  <button class="button" type="button" onClick={stopClip}>
                    Stop
                  </button>
                </Show>
              </div>
              <Show when={!clipReady()}>
                <p class="hint">Choose the video and set the clip first.</p>
              </Show>
              <p class="hint" role="status">
                {tapNote()}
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
                Leave the intro empty to use the words shown in grey. Students see plain text: links and formatting
                are not kept. At most {LIMITS.introChars} characters in {LIMITS.introParagraphs} paragraphs.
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
                      <p class={styles.code}>{code()}</p>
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
            This clears everything typed here.{" "}
            <button class="link" type="button" onClick={startOver}>
              Clear it and start a new lesson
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
