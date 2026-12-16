/**
 * The "Play it" mechanic: the student builds an instrument and plays it
 * twice across the same bars, with generated players around them each time.
 * The first take is free. The second follows a rule: climb from the lowest
 * note to the highest.
 *
 * Everything about a particular lesson comes from its data file: the story
 * text, the instrument's choices, every threshold and the odds the players
 * are drawn from. The strip, the tone and the timing of a take are handled
 * in plain TypeScript, in stage.ts, outside the screen's reactive state.
 */
import { createMemo, createSignal, For, Match, onSettled, Show, Switch } from "solid-js";
import type { JSX } from "@solidjs/web";
import { HandIn } from "../../components/HandIn";
import type { PlayItLesson } from "../../foundation/lesson";
import { newAttemptCode, resultUrl } from "../../foundation/result-link";
import { lessonKey, loadStored, saveStored } from "../../foundation/storage";
import { createToneEngine } from "../../foundation/tone";
import type { ScreenOptions } from "../mechanic";
import { choiceWords, cleanInstrumentName, newInstrument, voiceOf, type Instrument } from "./instrument";
import { OVERRIDE_NAMES } from "./overrides";
import { decodePath, encodePath, lineOf, type Line } from "./path";
import { Playback } from "./Playback";
import { fitProgress, newProgress, newSeed, passed, toEnvelope, type Progress } from "./result";
import type { RuinReason } from "./rules";
import { createStage, type RunEnd, type Stage } from "./stage";
import type { StripSource } from "./strip-input";
import type { RunKind, TakeView } from "./take";
import { controlWords, cueKey, cueWords, RUIN_WORDS, ruinAdvice } from "./words";
import styles from "./PlayIt.module.css";

type Step = "start" | "build" | "problem" | "free" | "orchestra" | "climb" | "finish";

/** How the last run on this step ended. */
interface Outcome {
  kind: RunKind;
  practice: boolean;
  ruin?: RuinReason;
  short?: boolean;
}

export function PlayIt(lesson: PlayItLesson, options: ScreenOptions): JSX.Element {
  const debug = options.mode === "debug";
  const { take: shape, instrument: rules, story } = lesson;
  const storageKey = lessonKey("play", lesson.id, debug && "debug");
  const engine = createToneEngine(lesson.sound);

  // A signal read straight after it is written still gives the old value, so
  // the latest progress and step are also kept in plain variables for the handlers.
  let current: Progress =
    fitProgress(loadStored<Progress>(storageKey), lesson) ?? newProgress(newAttemptCode(), newSeed(), lesson);
  let currentStep: Step = "start";
  let lastCueKey = "";

  // ----- Screen state -----
  const [progress, setProgress] = createSignal<Progress>(current);
  const [step, setStep] = createSignal<Step>("start");
  const [running, setRunning] = createSignal<{ kind: RunKind; practice: boolean }>();
  const [counting, setCounting] = createSignal(true);
  const [barNow, setBarNow] = createSignal(0);
  const [beatNow, setBeatNow] = createSignal(1);
  const [cue, setCue] = createSignal("");
  const [spokenCue, setSpokenCue] = createSignal("");
  const [outcome, setOutcome] = createSignal<Outcome>();
  const [practice, setPractice] = createSignal(false);
  const [nameDraft, setNameDraft] = createSignal(current.instrument?.n ?? "");
  const [source, setSource] = createSignal<StripSource>(
    window.matchMedia("(hover: none) and (pointer: coarse)").matches ? "touch" : "pointer",
  );

  let stage: Stage | undefined;
  let stageBox!: HTMLDivElement;
  let strip!: HTMLDivElement;
  let mark!: HTMLDivElement;
  let guide!: HTMLDivElement;
  let light!: HTMLDivElement;
  let readout: HTMLPreElement | undefined;
  let panelHeading: HTMLHeadingElement | undefined;
  const timers = new Set<ReturnType<typeof setTimeout>>();

  const later = (fn: () => void, ms: number) => {
    const id = setTimeout(() => {
      timers.delete(id);
      fn();
    }, ms);
    timers.add(id);
  };

  const save = (next: Progress) => {
    current = next;
    saveStored(storageKey, next);
    setProgress(next);
  };

  const instrumentOf = (from: Progress): Instrument => from.instrument ?? newInstrument(rules);
  const instrument = () => instrumentOf(progress());
  const lineFrom = (packed: string | undefined): Line | undefined => {
    const path = packed ? decodePath(packed, shape) : undefined;
    return path ? lineOf(path) : undefined;
  };
  const freeLine = createMemo(() => lineFrom(progress().free));
  const climbLine = createMemo(() => lineFrom(progress().climb));

  // Focus goes to the new panel's heading, so a screen reader says what happened.
  const focusHeading = () => later(() => panelHeading?.focus(), 60);

  const go = (next: Step) => {
    stage?.stop();
    engine.stopAll();
    currentStep = next;
    setRunning(undefined);
    setOutcome(undefined);
    setStep(next);
    // The strip can be tried freely while the instrument is being built.
    stage?.open(next === "build");
    focusHeading();
  };

  /** The first step that is not yet done, for a student who comes back. */
  const resumeStep = (): Step => {
    if (!current.instrument?.n) return "build";
    if (!current.free) return "problem";
    return current.climb ? "finish" : "orchestra";
  };

  // ----- The instrument -----

  const choose = (choice: number, option: number) => {
    const from = instrumentOf(current);
    const next = { ...from, c: from.c.map((picked, index) => (index === choice ? option : picked)) };
    save({ ...current, instrument: next });
    stage?.setVoice(voiceOf(next, rules));
  };

  const rename = (typed: string) => {
    setNameDraft(typed);
    save({ ...current, instrument: { ...instrumentOf(current), n: cleanInstrumentName(typed, rules) } });
  };

  // ----- A run -----

  const startRun = (kind: RunKind, practiceRun = false) => {
    engine.wake();
    // Ruined and stopped climbs count. Practice takes never do.
    if (kind === "climb" && !practiceRun) save({ ...current, takes: current.takes + 1 });
    lastCueKey = "";
    setOutcome(undefined);
    setCue("");
    setSpokenCue("");
    setCounting(true);
    setBarNow(0);
    setBeatNow(1);
    setRunning({ kind, practice: practiceRun });
    stage?.start(kind, practiceRun);
    later(() => {
      stageBox.scrollIntoView({ block: "nearest" });
      if (kind !== "empty") strip.focus({ preventScroll: true });
    }, 60);
  };

  const stopRun = () => {
    stage?.stop();
    setRunning(undefined);
    focusHeading();
  };

  const onView = (view: TakeView) => {
    setCounting(view.phase === "count-in");
    setBarNow(view.bar);
    setBeatNow(Math.max(1, view.beat));
    const words = cueWords(view.cue);
    setCue(words);
    // A screen reader is told a cue when it appears, and the countdown once a bar.
    const key = cueKey(view.cue);
    if (key !== lastCueKey) {
      lastCueKey = key;
      setSpokenCue(words);
    }
  };

  const onEnd = (end: RunEnd) => {
    const { kind, practice: practiceRun, view } = end;
    const done = view.phase === "done";
    const now = Math.floor(Date.now() / 1000);
    setRunning(undefined);
    setCue("");
    if (kind === "free" && done) {
      save({ ...current, free: encodePath(end.path), t: now });
      go("orchestra");
      return;
    }
    if (kind === "climb" && done && !practiceRun) {
      save({ ...current, climb: encodePath(end.path), climbShort: view.short === true, t: now });
    }
    setOutcome({ kind, practice: practiceRun, ruin: view.ruin, short: view.short });
    focusHeading();
  };

  // ----- The results link -----

  /** Empty until both takes are done and there is a name. */
  const link = (name: string) => {
    const envelope = toEnvelope(lesson, progress(), debug, name);
    return envelope ? resultUrl(envelope, options.siteRoot) : "";
  };

  // ----- Set-up once the screen exists -----

  onSettled(() => {
    stage = createStage(lesson, engine, { strip, mark, guide, light, readout }, { onView, onEnd, onSource: setSource });
    stage.setVoice(voiceOf(instrumentOf(current), rules));
    return () => {
      for (const id of timers) clearTimeout(id);
      stage?.dispose();
      engine.stopAll();
    };
  });

  // ----- Screen -----

  const heading = (text: () => string) => (
    <h2 tabindex="-1" ref={(element) => (panelHeading = element)}>
      {text()}
    </h2>
  );
  const paragraphs = (text: string[]) => <For each={text}>{(paragraph) => <p>{paragraph}</p>}</For>;
  const controls = () => (
    <For each={controlWords(source(), lesson.controls)}>{(line) => <p class="hint">{line}</p>}</For>
  );
  const takeLength = () =>
    `${shape.countInBars === 1 ? "One bar" : `${shape.countInBars} bars`} of count-in, then ${shape.bars} bars. A soft click marks each beat.`;
  const ruined = () => outcome()?.ruin;
  const ruinBlock = () => (
    <Show when={ruined()}>
      {(reason) => (
        <>
          <p class="verdict fail">
            <span aria-hidden="true">✕ </span>
            {RUIN_WORDS[reason()]}
          </p>
          <p>{ruinAdvice(reason(), lesson)}</p>
        </>
      )}
    </Show>
  );
  const runWords = () => {
    const now = running();
    if (!now) return "Try your instrument";
    if (now.kind === "empty") return "The empty bars";
    if (now.kind === "free") return "Your answer";
    return now.practice ? "Practice climb: not counted" : `The climb: take ${progress().takes}`;
  };
  const climbHeading = () => {
    const last = outcome();
    if (last?.ruin) return last.practice ? "Practice take ruined" : "Take ruined";
    if (last?.kind === "climb") return last.practice ? "Practice over" : `Take ${progress().takes} complete`;
    return "The session's answer";
  };

  const startPanel = () => (
    <section class="panel">
      {heading(() => "Before you start")}
      {paragraphs(lesson.intro)}
      <p>Use headphones if you can: with them, the players sit all around you. The activity also works without them.</p>
      <div class="actions">
        <button
          class="button primary"
          type="button"
          onClick={() => {
            // Sound starts on a tap.
            engine.wake();
            go(resumeStep());
          }}
        >
          {progress().instrument?.n ? "Carry on" : "Start"}
        </button>
      </div>
    </section>
  );

  const buildPanel = () => (
    <section class="panel">
      {heading(() => "Build your instrument")}
      <For each={rules.choices}>
        {(choice, index) => (
          <fieldset class={styles.choice}>
            <legend>
              {choice.question} <span class="hint">({choice.term})</span>
            </legend>
            <div class={styles.options}>
              <For each={choice.options}>
                {(option, optionIndex) => (
                  <label class={styles.option}>
                    <input
                      type="radio"
                      name={`${lesson.id}:${choice.id}`}
                      checked={instrument().c[index()] === optionIndex()}
                      onChange={() => choose(index(), optionIndex())}
                    />
                    {option.name}
                  </label>
                )}
              </For>
            </div>
          </fieldset>
        )}
      </For>
      <label class="field">
        <span>Name your instrument</span>
        <input
          class="text-field"
          type="text"
          autocomplete="off"
          spellcheck="false"
          maxlength={rules.nameMaxLength}
          value={nameDraft()}
          onInput={(event) => rename(event.currentTarget.value)}
        />
      </label>
      <p>Try it on the strip below. You can change your choices as often as you like.</p>
      {controls()}
    </section>
  );

  const problemPanel = () => (
    <section class="panel">
      {heading(() => "The problem")}
      <Show when={outcome()?.kind === "empty" && !ruined()} fallback={paragraphs(story.problem)}>
        <p>That is how long {shape.bars} empty bars are.</p>
      </Show>
      <p class="hint">{takeLength()} You only listen and watch the bars go by.</p>
      <div class="actions">
        <button class="button primary" type="button" onClick={() => startRun("empty")}>
          Hear the empty bars
        </button>
        <button class="button" type="button" onClick={() => go("free")}>
          Go on to your answer
        </button>
      </div>
    </section>
  );

  const freePanel = () => (
    <section class="panel">
      {heading(() => (ruined() ? "Take ruined" : "Your answer"))}
      {ruinBlock()}
      <Show when={!ruined()}>{paragraphs(story.free)}</Show>
      {controls()}
      <p class="hint">{takeLength()}</p>
      <div class="actions">
        <button class="button primary" type="button" onClick={() => startRun("free")}>
          {progress().free ? "Play a new answer" : "Start"}
        </button>
        <Show when={progress().free}>
          <button class="button" type="button" onClick={() => go("orchestra")}>
            Keep the answer I have
          </button>
        </Show>
      </div>
    </section>
  );

  const orchestraPanel = () => (
    <section class="panel">
      {heading(() => "The orchestra takes your idea")}
      {paragraphs(story.orchestra)}
      <Show when={freeLine()}>
        {(line) => (
          <Playback
            lesson={lesson}
            shape={shape}
            kind="free"
            line={line()}
            instrument={instrument()}
            looseness={progress().loose / 100}
            seed={progress().seed}
            engine={engine}
            label="Your answer with the orchestra"
            whose="your"
            explain
            debug={debug}
          />
        )}
      </Show>
      <label class="field">
        <span>Looseness</span>
        <input
          class={styles.dial}
          type="range"
          min="0"
          max="100"
          step="1"
          value={progress().loose}
          aria-valuetext={`${progress().loose}% of the way from tight to scattered`}
          onInput={(event) => save({ ...current, loose: Number(event.currentTarget.value) })}
        />
      </label>
      <p class={styles.dialEnds} aria-hidden="true">
        <span>Tight</span>
        <span>Scattered</span>
      </p>
      <div class="actions">
        <button class="button primary" type="button" onClick={() => go("climb")}>
          Next: the session's answer
        </button>
        <button class="button" type="button" onClick={() => go("free")}>
          Play a new answer
        </button>
      </div>
    </section>
  );

  const climbPanel = () => (
    <section class="panel">
      {heading(climbHeading)}
      {ruinBlock()}
      <Show
        when={outcome()?.kind === "climb" && !ruined()}
        fallback={<Show when={!ruined()}>{paragraphs(story.climb)}</Show>}
      >
        <p class="verdict pass">
          <span aria-hidden="true">✓ </span>
          {outcome()?.short ? "You ended a little short of the top." : "You reached the top."}
        </p>
        <Show when={outcome()?.practice}>
          <p>That was practice, so it was not counted.</p>
        </Show>
      </Show>
      <Show when={!ruined() && !outcome()?.practice && climbLine()}>
        {(line) => (
          <>
            <p>Hear your climb with the orchestra. Every player rises on a path of their own.</p>
            <Playback
              lesson={lesson}
              shape={shape}
              kind="climb"
              line={line()}
              instrument={instrument()}
              looseness={progress().loose / 100}
              seed={progress().seed}
              engine={engine}
              label="Your climb with the orchestra"
              whose="your"
              debug={debug}
            />
          </>
        )}
      </Show>
      {controls()}
      <p class="hint">
        {takeLength()} Start on your lowest note, and reach the top in the last{" "}
        {shape.bars - lesson.rules.earlyBeforeBar + 1} bars.
      </p>
      <label class={styles.check}>
        <input type="checkbox" checked={practice()} onChange={(event) => setPractice(event.currentTarget.checked)} />
        Practice with a guide line. A practice take is not counted.
      </label>
      <div class="actions">
        <button
          class={["button", { primary: !progress().climb }]}
          type="button"
          onClick={() => startRun("climb", practice())}
        >
          <Show when={practice()} fallback={`Start take ${progress().takes + 1}`}>
            Start a practice take
          </Show>
        </button>
        <Show when={progress().climb}>
          <button class="button primary" type="button" onClick={() => go("finish")}>
            Finish
          </button>
        </Show>
      </div>
    </section>
  );

  const finishPanel = () => (
    <section class="panel">
      {heading(() => "Finished")}
      {paragraphs(story.finish)}
      <dl class="facts">
        <div>
          <dt>Instrument</dt>
          <dd>
            {instrument().n} <span class="hint">({choiceWords(instrument(), rules)})</span>
          </dd>
        </div>
        <div>
          <dt>Climb</dt>
          <dd>
            {progress().climbShort ? "Ended a little short of the top" : "Reached the top"}, in{" "}
            {progress().takes === 1 ? "1 take" : `${progress().takes} takes`}
          </dd>
        </div>
      </dl>
      <Show when={passed(progress())}>
        <HandIn linkFor={link} carries="your instrument and both of your takes" />
      </Show>
      <h3>Play again</h3>
      <p>You can play either take again. Your link carries the latest of each.</p>
      <div class="actions">
        <button class="button" type="button" onClick={() => go("climb")}>
          The climb
        </button>
        <button class="button" type="button" onClick={() => go("orchestra")}>
          My answer
        </button>
        <button class="button" type="button" onClick={() => go("build")}>
          My instrument
        </button>
      </div>
    </section>
  );

  const stageBlock = () => (
    <div class={styles.stage} hidden={!running() && step() !== "build"} ref={(element) => (stageBox = element)}>
      <div
        class={styles.strip}
        role="slider"
        tabindex="0"
        aria-label="Pitch"
        aria-orientation="vertical"
        aria-valuemin="0"
        aria-valuemax="100"
        hidden={running()?.kind === "empty"}
        ref={(element) => (strip = element)}
      >
        <span class={styles.end} data-end="high" aria-hidden="true">
          High
        </span>
        <div class={styles.guide} hidden ref={(element) => (guide = element)} />
        <div class={styles.mark} ref={(element) => (mark = element)} />
        <span class={styles.end} data-end="low" aria-hidden="true">
          Low
        </span>
      </div>
      <div class={styles.side}>
        <p class={styles.what}>{runWords()}</p>
        <div class="beat-light" aria-hidden="true" hidden={!running()} ref={(element) => (light = element)} />
        <Show when={running()}>
          <p class={styles.count}>
            <Show when={!counting()} fallback={`Count-in: ${beatNow()}`}>
              Bar {barNow()} of {shape.bars}
              <span>Beat {beatNow()}</span>
            </Show>
          </p>
          <p class={styles.cue} aria-hidden="true">
            {cue()}
          </p>
          <button class={["button", styles.stop]} type="button" onClick={stopRun}>
            Stop
          </button>
        </Show>
        <p class="visually-hidden" role="status">
          {spokenCue()}
        </p>
        {debug ? <pre class={styles.readout} ref={(element) => (readout = element)} /> : null}
      </div>
    </div>
  );

  return (
    <main class="activity">
      <header class="activity-header">
        <h1>{lesson.title}</h1>
        <Show when={debug}>
          <p class="notice">
            Debug mode. Results made here are marked as test results. The address accepts these numbers:{" "}
            {OVERRIDE_NAMES.join(", ")}.
          </p>
        </Show>
      </header>

      <Show when={!running()}>
        <Switch>
          <Match when={step() === "start"}>{startPanel()}</Match>

          <Match when={step() === "build"}>{buildPanel()}</Match>

          <Match when={step() === "problem"}>{problemPanel()}</Match>

          <Match when={step() === "free"}>{freePanel()}</Match>

          <Match when={step() === "orchestra"}>{orchestraPanel()}</Match>

          <Match when={step() === "climb"}>{climbPanel()}</Match>

          <Match when={step() === "finish"}>{finishPanel()}</Match>
        </Switch>
      </Show>

      {stageBlock()}

      <Show when={!running() && step() === "build"}>
        <div class="actions">
          <button
            class="button primary"
            type="button"
            disabled={!progress().instrument?.n}
            onClick={() => go("problem")}
          >
            Next: the problem
          </button>
        </div>
        <p class="hint" role="status">
          <Show when={!progress().instrument?.n}>Name your instrument to go on.</Show>
        </p>
      </Show>
    </main>
  );
}
