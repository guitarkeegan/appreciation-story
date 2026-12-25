/**
 * The first kind of "Make it": the student cuts a tape loop. They play the
 * tape, mark a start and an end by ear, and move the ends until the loop goes
 * round in time. The strip of tape is blank, as real tape is. Once the loop
 * passes, they treat it.
 *
 * Everything about a particular lesson comes from its data file: the
 * recording, the tolerance, the treatments and the words on screen. This file
 * names no instrument and no song.
 */
import { createSignal, For, onSettled, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import { HandIn } from "../../components/HandIn";
import { RecordingCredit } from "../../components/RecordingCredit";
import { audioContext, unlockAudio } from "../../foundation/audio";
import type { CutLoopLesson } from "../../foundation/lesson";
import type { StemCredit } from "../../foundation/stems";
import { timeAtBar, barAt } from "../../foundation/loop-math";
import { newAttemptCode, resultUrl } from "../../foundation/result-link";
import { lessonKey, loadStored, removeStored, saveStored } from "../../foundation/storage";
import { createTapeDeck, type TapeDeck } from "../../foundation/tape-loop";
import type { ScreenOptions } from "../mechanic";
import {
  chainOf,
  choose,
  clearMarks,
  fitsLesson,
  isCut,
  judgeLoop,
  newProgress,
  nudge,
  place,
  recordCheck,
  setOver,
  type End,
  type LoopProgress,
} from "./cutting";
import { toEnvelope } from "./result";
import { loadTape, type LoadedTape } from "./tape";
import styles from "./CutLoop.module.css";

type Heard = "tape" | "loop";
type TapeStatus = "loading" | "ready" | "failed";

/** The keys under the left hand: mark the start, mark the end, and flip between the tape and the loop. */
const KEYS = { start: "s", end: "e", flip: "f" } as const;

/** How often the playhead is redrawn. */
const WATCH_MS = 40;

const END_WORDS: Record<End, string> = { start: "Start of the loop", end: "End of the loop" };

export function CutLoop(lesson: CutLoopLesson, options: ScreenOptions): JSX.Element {
  const debug = options.mode === "debug";
  // The key leaves out the lesson's version, so a corrected lesson does not
  // hand a student a second first check.
  /** The ordinary page's saved copy. Debug mode keeps its own, and its clear button removes both. */
  const ordinaryKey = lessonKey("loop", lesson.id);
  const storageKey = debug ? lessonKey("loop", lesson.id, "debug") : ordinaryKey;
  const fresh = () => newProgress(newAttemptCode(), lesson);
  const stored = loadStored<LoopProgress>(storageKey);

  // A signal read straight after it is written still gives the old value, so
  // the latest progress is also kept in a plain variable for the handlers.
  let current: LoopProgress = fitsLesson(stored, lesson) ? stored : fresh();

  // ----- Screen state -----
  const [progress, setProgress] = createSignal<LoopProgress>(current);
  const [status, setStatus] = createSignal<TapeStatus>("loading");
  const [playing, setPlaying] = createSignal(false);
  const [heard, setHeard] = createSignal<Heard>("tape");
  const [credit, setCredit] = createSignal<StemCredit>();
  /** Said when a mark could not be made. */
  const [refused, setRefused] = createSignal("");

  const cut = () => isCut(progress());

  /** What the switch is set to. Kept beside its signal for the same reason as the progress. */
  let chosen: Heard = "tape";
  let tape: LoadedTape | undefined;
  let deck: TapeDeck | undefined;
  let strip: HTMLDivElement | undefined;
  let region: HTMLDivElement | undefined;
  let playhead: HTMLDivElement | undefined;
  const handles: Partial<Record<End, HTMLInputElement>> = {};

  // ----- The strip of tape, drawn directly -----

  /** Puts one handle where its end of the loop is, or hides it until that end is marked. */
  const drawHandle = (which: End, seconds: number | undefined) => {
    const handle = handles[which];
    if (!handle || !tape) return;
    handle.hidden = seconds === undefined;
    if (seconds === undefined) return;
    handle.value = String(seconds);
    // Not the time: a length read off the screen could be matched by arithmetic.
    handle.setAttribute("aria-valuetext", `${Math.round((seconds / tape.length) * 100)} percent along the tape`);
  };

  /** Shades the tape between two times. */
  const drawRegion = (start: number | undefined, end: number | undefined) => {
    if (!region || !tape) return;
    region.hidden = start === undefined || end === undefined;
    region.style.setProperty("--from", String((start ?? 0) / tape.length));
    region.style.setProperty("--to", String((end ?? 0) / tape.length));
  };

  const draw = () => {
    drawHandle("start", current.start);
    drawHandle("end", current.end);
    drawRegion(current.start, current.end);
  };

  // ----- Sound -----

  /** Gives the deck the loop and its treatments as they stand. */
  const setDeck = () => {
    if (!deck) return;
    if (isCut(current)) deck.setCut(current.start, current.end);
    deck.setChain(chainOf(lesson, current.chosen));
    deck.setOver(current.over);
  };

  const save = (next: LoopProgress) => {
    current = next;
    saveStored(storageKey, next);
    setProgress(next);
    draw();
    setDeck();
  };

  /** Plays what the switch is set to. A loop that is not cut yet cannot be played, so the tape is. */
  const start = () => {
    if (!deck) return;
    if (chosen === "loop" && isCut(current)) deck.playLoop();
    else deck.playTape();
    setPlaying(true);
  };

  const togglePlay = () => {
    if (!tape) return;
    if (!deck) {
      // The sound system starts on the first press, as browsers require.
      unlockAudio();
      const context = audioContext();
      if (!context) {
        setStatus("failed");
        return;
      }
      deck = createTapeDeck(context, tape.deck);
      setDeck();
    }
    if (deck.mode() === "stopped") {
      start();
      return;
    }
    deck.stop();
    setPlaying(false);
  };

  const hear = (what: Heard) => {
    chosen = what;
    setHeard(what);
    setRefused("");
    if (deck && deck.mode() !== "stopped") start();
  };

  // ----- The student's moves -----

  /** Marks an end where the tape is now. Only while the whole tape is playing. */
  const mark = (which: End) => {
    if (!deck || !tape || deck.mode() !== "tape" || current.passed) return;
    const next = place(current, lesson, which, deck.time(), tape.length);
    setRefused(next === current ? "Mark the end after the start, and a little later than it." : "");
    save(next);
  };

  /** Takes both marks off. There is no loop to hear then, so the whole tape is. */
  const clear = () => {
    setRefused("");
    save(clearMarks(current));
    hear("tape");
  };

  const move = (which: End, ms: number) => {
    if (!tape) return;
    setRefused("");
    save(nudge(current, lesson, which, ms, tape.length));
  };

  /** A handle let go after a drag. A place the loop cannot have puts the handle back. */
  const drop = (which: End, seconds: number) => {
    if (!tape) return;
    save(place(current, lesson, which, seconds, tape.length));
  };

  const check = () => {
    if (!tape) return;
    setRefused("");
    save(recordCheck(current, lesson, tape.lines, Math.floor(Date.now() / 1000)));
  };

  /** The arrow keys on a handle move it by a nudge. On their own they would move it by a hair and count every one. */
  const onHandleKey = (which: End, event: KeyboardEvent) => {
    const way = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[event.key];
    if (way === undefined) return;
    event.preventDefault();
    move(which, way * (event.shiftKey ? lesson.nudgeMs.large : lesson.nudgeMs.small));
  };

  const onKey = (event: KeyboardEvent) => {
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    const at = document.activeElement;
    // The letter belongs to whatever is being typed, such as the student's name.
    if (at instanceof HTMLTextAreaElement || (at instanceof HTMLInputElement && at.type === "text")) return;
    const key = event.key.toLowerCase();
    if (key === KEYS.start) mark("start");
    else if (key === KEYS.end) mark("end");
    else if (key === KEYS.flip && isCut(current)) hear(chosen === "tape" ? "loop" : "tape");
    else return;
    event.preventDefault();
  };

  /** A press on the tape itself moves the whole tape there. */
  const seek = (event: PointerEvent) => {
    if (!deck || !strip || !tape || deck.mode() === "loop") return;
    const box = strip.getBoundingClientRect();
    const along = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
    deck.seek(along * tape.length);
  };

  onSettled(() => {
    let disposed = false;
    loadTape(lesson, import.meta.env.BASE_URL, location.href).then(
      (loaded) => {
        if (disposed) return;
        tape = loaded;
        for (const handle of Object.values(handles)) handle.max = String(loaded.length);
        draw();
        setCredit(loaded.credit);
        setStatus("ready");
      },
      () => disposed || setStatus("failed"),
    );
    window.addEventListener("keydown", onKey);
    // The playhead is written to directly: nothing else on screen follows the position.
    const timer = setInterval(() => {
      if (!deck || !playhead || !tape) return;
      playhead.hidden = false;
      playhead.style.setProperty("--at", String(deck.time() / tape.length));
    }, WATCH_MS);
    return () => {
      disposed = true;
      window.removeEventListener("keydown", onKey);
      clearInterval(timer);
      deck?.destroy();
    };
  });

  /** Empty until there is a first check and a name. */
  const link = (name: string) => {
    const envelope = toEnvelope(lesson, progress(), debug, name);
    return envelope ? resultUrl(envelope, options.siteRoot) : "";
  };

  // ----- Screen -----

  const canMark = () => playing() && heard() === "tape" && !progress().passed;

  const handle = (which: End) => (
    <input
      class={[styles.handle, which === "start" ? styles.startHandle : styles.endHandle]}
      type="range"
      min="0"
      max="1"
      step="0.001"
      hidden
      aria-label={END_WORDS[which]}
      disabled={progress().passed}
      ref={(element) => (handles[which] = element)}
      onInput={(event) => {
        const at = Number(event.currentTarget.value);
        drawRegion(which === "start" ? at : current.start, which === "end" ? at : current.end);
      }}
      onChange={(event) => drop(which, Number(event.currentTarget.value))}
      onKeyDown={(event) => onHandleKey(which, event)}
    />
  );

  const nudges = (which: End) => (
    <div class={styles.nudge} role="group" aria-label={END_WORDS[which]}>
      <span class={styles.nudgeName}>{END_WORDS[which]}</span>
      <span class={styles.steps}>
        <span class="hint">Earlier</span>
        <button
          class="button"
          type="button"
          aria-label="Earlier, a large step"
          onClick={() => move(which, -lesson.nudgeMs.large)}
        >
          <span aria-hidden="true">◀◀</span>
        </button>
        <button
          class="button"
          type="button"
          aria-label="Earlier, a small step"
          onClick={() => move(which, -lesson.nudgeMs.small)}
        >
          <span aria-hidden="true">◀</span>
        </button>
        <button
          class="button"
          type="button"
          aria-label="Later, a small step"
          onClick={() => move(which, lesson.nudgeMs.small)}
        >
          <span aria-hidden="true">▶</span>
        </button>
        <button
          class="button"
          type="button"
          aria-label="Later, a large step"
          onClick={() => move(which, lesson.nudgeMs.large)}
        >
          <span aria-hidden="true">▶▶</span>
        </button>
        <span class="hint">Later</span>
      </span>
    </div>
  );

  /** The numbers the student never sees. */
  const numbers = () => {
    const now = progress();
    if (!tape || !isCut(now)) return "No loop yet";
    const judged = judgeLoop(lesson, tape.lines, now.start, now.end);
    const length = Math.round((now.end - now.start) * 1000);
    return `${now.start.toFixed(3)} s to ${now.end.toFixed(3)} s · ${length} ms long · ${judged.offMs.toFixed(1)} ms off ${judged.bars} bar(s)`;
  };

  /** Debug: puts the end exactly one bar after the start. */
  const cutOneBar = () => {
    if (!tape || !isCut(current)) return;
    const ideal = timeAtBar(tape.lines, barAt(tape.lines, current.start) + (lesson.bars[0] ?? 1));
    save(place(current, lesson, "end", ideal, tape.length));
  };

  const handIn = () => (
    <Show when={progress().checks > 0}>
      <HandIn
        linkFor={link}
        carries={
          progress().passed
            ? "your loop, how you treated it, and how far off it was at your first check"
            : "your loop and how far off it was at your first check. You can hand it in now, or keep going first"
        }
      />
    </Show>
  );

  return (
    <main class="activity">
      <header class="activity-header">
        <h1>{lesson.title}</h1>
        <Show when={debug}>
          <p class="notice">
            Debug mode. The loop's numbers are shown, and results made here are marked as test results.
          </p>
        </Show>
      </header>

      <section class="panel">
        <For each={lesson.intro}>{(paragraph) => <p>{paragraph}</p>}</For>
      </section>

      <section class="panel">
        <h2>Cut the loop</h2>
        <For each={lesson.cutting}>{(paragraph) => <p>{paragraph}</p>}</For>

        <Show when={status() === "loading"}>
          <p class="hint">Loading the tape…</p>
        </Show>
        <Show when={status() === "failed"}>
          <p class="notice" role="status">
            The tape could not be loaded. It may not be on this site yet. If it should be, check your connection and
            reload the page.
          </p>
        </Show>

        <div class={styles.transport}>
          <button class="button primary" type="button" disabled={status() !== "ready"} onClick={togglePlay}>
            {playing() ? "Stop" : "Play"}
          </button>
          <div class={styles.switch} role="group" aria-label="What you hear">
            <button
              class="button"
              type="button"
              aria-pressed={heard() === "tape" ? "true" : "false"}
              onClick={() => hear("tape")}
            >
              The whole tape
            </button>
            <button
              class="button"
              type="button"
              aria-pressed={heard() === "loop" ? "true" : "false"}
              disabled={!cut()}
              onClick={() => hear("loop")}
            >
              My loop
            </button>
          </div>
        </div>

        {/* The tape is blank on purpose. A drawn waveform would let the student cut by eye. */}
        <div class={styles.bench}>
          <div class={styles.strip} ref={(element) => (strip = element)} onPointerDown={seek}>
            <div class={styles.region} hidden ref={(element) => (region = element)} />
            <div class={styles.playhead} hidden ref={(element) => (playhead = element)} />
          </div>
          {handle("start")}
          {handle("end")}
        </div>

        <Show when={!progress().passed}>
          <div class="actions">
            {/* A mark is made when the finger goes down, not when it lifts. A click with no pointer is the keyboard. */}
            <button
              class="button"
              type="button"
              disabled={!canMark()}
              onPointerDown={() => mark("start")}
              onClick={(event) => event.detail === 0 && mark("start")}
            >
              Mark start
            </button>
            <button
              class="button"
              type="button"
              disabled={!canMark() || progress().start === undefined}
              onPointerDown={() => mark("end")}
              onClick={(event) => event.detail === 0 && mark("end")}
            >
              Mark end
            </button>
            <button class="button" type="button" disabled={progress().start === undefined} onClick={clear}>
              Clear marks
            </button>
          </div>
          <p class="hint">
            <Show when={canMark()} fallback="Play the whole tape to mark it.">
              Press each mark on the beat, as the tape goes by.
            </Show>
          </p>
          <p class={`hint ${styles.keys}`}>
            Keys: <kbd>{KEYS.start.toUpperCase()}</kbd> marks the start, <kbd>{KEYS.end.toUpperCase()}</kbd> marks the
            end, and <kbd>{KEYS.flip.toUpperCase()}</kbd> flips between the tape and your loop.
          </p>
          <p role="status">{refused()}</p>

          <Show when={cut()}>
            {nudges("start")}
            {nudges("end")}
          </Show>
        </Show>

        <p role="status">
          <Show when={progress().passed}>
            <strong>It goes round in time.</strong> This loop is yours to keep.
          </Show>
          <Show when={!progress().passed && progress().checks > 0}>
            <strong>Not yet.</strong> The loop is not a whole number of bars long, so it lurches where it joins. Move an
            end, listen, and check again.
          </Show>
        </p>
        <Show when={!progress().passed}>
          <div class="actions">
            <button class="button primary" type="button" disabled={!cut()} onClick={check}>
              Check the loop
            </button>
          </div>
          <p class="hint">
            <Show when={progress().checks > 0} fallback="A check says whether the loop goes round in time.">
              Checks: {progress().checks}
            </Show>
          </p>
        </Show>

        <Show when={debug}>
          <p class={styles.debug}>{numbers()}</p>
          <div class="actions">
            <button class="link" type="button" onClick={cutOneBar}>
              Put the end one bar after the start
            </button>
            <button
              class="link"
              type="button"
              onClick={() => {
                save(fresh());
                removeStored(storageKey);
                removeStored(ordinaryKey);
                hear("tape");
              }}
            >
              Clear this lesson
            </button>
          </div>
        </Show>
        {/* The hand-in step closes the last panel on screen. */}
        <Show when={!progress().passed}>{handIn()}</Show>
      </section>

      <Show when={progress().passed}>
        <section class="panel">
          <h2>Treat the loop</h2>
          <For each={lesson.treating}>{(paragraph) => <p>{paragraph}</p>}</For>
          <For each={lesson.treatments} keyed={false}>
            {(treatment, index) => (
              <fieldset class={styles.treatment}>
                <legend>{treatment().name}</legend>
                <For each={treatment().options} keyed={false}>
                  {(option, choice) => (
                    <label>
                      <input
                        type="radio"
                        name={`treatment-${treatment().id}`}
                        checked={progress().chosen[index] === choice}
                        onChange={() => save(choose(current, lesson, index, choice))}
                      />{" "}
                      {option().name}
                    </label>
                  )}
                </For>
              </fieldset>
            )}
          </For>
          <Show when={lesson.over}>
            {(over) => (
              <label class={styles.over}>
                <input
                  type="checkbox"
                  checked={progress().over}
                  onChange={(event) => save(setOver(current, event.currentTarget.checked))}
                />{" "}
                {over().name}
              </label>
            )}
          </Show>
          <For each={lesson.finish}>{(paragraph) => <p>{paragraph}</p>}</For>
          {handIn()}
        </section>
      </Show>
      <RecordingCredit credit={credit()} />
    </main>
  );
}
