/**
 * The lesson builder for the "Feel it" mechanic: six steps that take a teacher
 * from a YouTube link to a student link, a setup link and an assignment code.
 *
 * Nothing is stored on a server. Unfinished work is kept in the browser, and
 * the setup link is the teacher's only saved copy of a finished lesson.
 *
 * This file holds the lesson being built, its checks, saving unfinished work,
 * the step list and the notices. Each step's screen is a component beside it,
 * and the teacher's video player is in `clip-player.ts`.
 */
import { createEffect, createMemo, createSignal, createStore, Match, onSettled, Show, Switch } from "solid-js";
import type { JSX } from "@solidjs/web";
import { removeStored, saveStored } from "../../../foundation/storage";
import { tapsNeeded } from "../scoring";
import { specCode, specToLink, type FeelItSpec } from "../spec";
import { readClock } from "../words";
import { BuilderFooter, StepList } from "./BuilderNav";
import { ClipStep } from "./ClipStep";
import { createClipPlayer, type ClipMode, type VideoStatus } from "./clip-player";
import {
  blankDraft,
  builderStorageKey,
  checkDraft,
  draftFromSpec,
  parseVideoId,
  problemsOf,
  STEPS,
  type BuilderStart,
  type Draft,
  type SavedDraft,
  type Step,
} from "./draft";
import { blankPasted, type Pasted } from "./PasteBox";
import { ShareStep } from "./ShareStep";
import { ChangedNotice, FailedSettings, NotReady, StepHeading } from "./StepParts";
import { TeacherVideo } from "./TeacherVideo";
import { TempoStep } from "./TempoStep";
import { TryOut } from "./TryOut";
import { VideoStep } from "./VideoStep";
import { WordsStep } from "./WordsStep";
import styles from "./Builder.module.css";

export interface BuilderOptions {
  /** Address of the site's home, used to build the links a teacher shares. */
  siteRoot: string;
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

  const setField = (key: keyof Draft, value: string) => {
    setDraft((next) => {
      next[key] = value;
    });
  };
  const setWholeDraft = (whole: Draft) => {
    setDraft((next) => {
      Object.assign(next, whole);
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
  /** What the teacher's player is doing: nothing, playing the clip, or a tap-along run. */
  const [playing, setPlaying] = createSignal<ClipMode>();
  const [blocked, setBlocked] = createSignal(false);
  const [clipNote, setClipNote] = createSignal("");
  /** Counts tries at loading the video, so "try again" loads the same link again. */
  const [loadTry, setLoadTry] = createSignal(0);
  // What the tempo step and the "paste JSON" box hold is kept here, so that it
  // is still there after a visit to another step.
  const [readings, setReadings] = createSignal<number[]>([]);
  const [tapNote, setTapNote] = createSignal("");
  const [pasted, setPasted] = createStore<Pasted>(blankPasted());
  const [confirmingReset, setConfirmingReset] = createSignal(false);

  let videoMount!: HTMLDivElement;
  let middle!: HTMLElement;
  let tryMount!: HTMLDivElement;

  // ----- The teacher's player -----
  const player = createClipPlayer(() => videoMount, {
    onStatus: (status) => setVideoStatus(status),
    onBlocked: (isBlocked) => setBlocked(isBlocked),
    onPlaying: (mode) => {
      setPlaying(mode);
      if (!mode) return;
      setTapNote("");
      setClipNote("");
    },
    onNeverStarted: () => setClipNote("The clip did not play. Its start time may be after the end of the video."),
  });

  const videoId = createMemo(() => parseVideoId(draft.video));
  /** The clip in seconds. NaN where a time is missing or cannot be read. */
  const clip = () => ({ start: readClock(draft.startSec) ?? NaN, stop: readClock(draft.stopSec) ?? NaN });
  const clipReady = () => {
    const { start, stop } = clip();
    return videoStatus() === "ready" && stop > start;
  };

  // A new link loads its video at once, so a video that refuses to embed is known on step one.
  createEffect(
    () => [videoId(), loadTry()] as const,
    ([id]) => {
      setReadings([]);
      setTapNote("");
      setClipNote("");
      player.load(id);
    },
  );
  onSettled(() => () => player.destroy());

  // ----- Moving between steps -----

  const go = (next: Step) => {
    player.stop();
    setConfirmingReset(false);
    setStep(next);
    // On "Try it" with a ready lesson, the activity's own first heading takes focus.
    setTimeout(() => {
      const heading = "h2[tabindex]";
      const tryHeading = next === "try" ? tryMount.querySelector<HTMLElement>(heading) : undefined;
      (tryHeading ?? middle.querySelector<HTMLElement>(heading))?.focus();
    }, 60);
  };
  const neighbour = (offset: number): Step | undefined => STEPS[STEPS.indexOf(step()) + offset];
  const usesVideo = () => step() === "video" || step() === "clip" || step() === "tempo";
  const stepProblems = () => problems().filter((problem) => problem.step === step());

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

  const tapsAlone = () => {
    const ready = spec();
    return ready ? tapsNeeded(ready.take) : undefined;
  };
  const changedNotice = () => (
    <ChangedNotice changed={changedSinceOpened()} code={code()} openedCode={openedCode} onUndo={backToOpened} />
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
        <StepList current={step()} onGo={go} />
      </header>

      <main
        class={["activity", styles.middle]}
        hidden={step() === "try" && spec() !== undefined}
        ref={(element) => (middle = element)}
      >
        <TeacherVideo
          shown={usesVideo()}
          status={videoStatus()}
          blocked={blocked()}
          mountRef={(element) => (videoMount = element)}
          onTryAgain={() => setLoadTry((count) => count + 1)}
        />

        <Switch>
          <Match when={step() === "video"}>
            <VideoStep
              draft={draft}
              onField={setField}
              videoReady={videoStatus() === "ready"}
              problems={stepProblems()}
              pasted={pasted}
              onPasted={(change) => setPasted((next) => void Object.assign(next, change))}
              onFill={setWholeDraft}
              siteRoot={options.siteRoot}
            />
          </Match>
          <Match when={step() === "clip"}>
            <ClipStep
              draft={draft}
              onField={setField}
              videoReady={videoStatus() === "ready"}
              clipReady={clipReady()}
              clip={clip()}
              playing={playing() === "clip"}
              note={clipNote()}
              player={player}
              problems={stepProblems()}
            />
          </Match>
          <Match when={step() === "tempo"}>
            <TempoStep
              draft={draft}
              onField={setField}
              clipReady={clipReady()}
              clip={clip()}
              tapping={playing() === "tapping"}
              player={player}
              readings={readings()}
              onReadings={setReadings}
              note={tapNote() || clipNote()}
              onTapNote={setTapNote}
              tapsAlone={tapsAlone()}
              problems={stepProblems()}
            />
          </Match>
          <Match when={step() === "words"}>
            <WordsStep draft={draft} onField={setField} tapsAlone={tapsAlone()} problems={stepProblems()} />
          </Match>
          <Match when={step() === "try"}>
            <section class="panel">
              <StepHeading text="Try it" />
              <NotReady problems={problems()} onGo={go} />
            </section>
          </Match>
          <Match when={step() === "share"}>
            <ShareStep
              link={link()}
              code={code()}
              siteRoot={options.siteRoot}
              problems={problems()}
              onGo={go}
              notice={changedNotice()}
            />
          </Match>
        </Switch>
      </main>

      <div ref={(element) => (tryMount = element)}>
        <TryOut link={step() === "try" ? link() : undefined} siteRoot={options.siteRoot} />
      </div>

      <BuilderFooter
        previous={neighbour(-1)}
        next={neighbour(1)}
        onGo={go}
        fromLink={from !== undefined}
        confirming={confirmingReset()}
        onConfirming={setConfirmingReset}
        onStartOver={startOver}
      />
    </>
  );
}
