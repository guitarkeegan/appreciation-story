/**
 * The "Map it" mechanic: the student labels the sections of a piece while it
 * plays. A check marks each section right or wrong and never gives the answer.
 *
 * Everything about a particular lesson comes from its data file: the pieces,
 * their answer keys, the labels and the words on screen. This file names no
 * label and no song.
 */
import { createMemo, createSignal, For, onSettled, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import { HandIn } from "../../components/HandIn";
import { clockWords } from "../../foundation/clock-words";
import type { MapItLesson, MapPiece } from "../../foundation/lesson";
import { newAttemptCode, resultUrl } from "../../foundation/result-link";
import { watchTime } from "../../foundation/sound-source";
import { lessonKey, loadStored, removeStored, saveStored } from "../../foundation/storage";
import { createVideo, watchUrl, type Video } from "../../foundation/video";
import {
  choose,
  fitsPiece,
  labelsFor,
  newProgress,
  recordCheck,
  sectionAt,
  sectionsOf,
  unlabelled,
  type PieceProgress,
} from "./checking";
import { toEnvelope } from "./result";
import styles from "./MapIt.module.css";

export type MapItMode = "student" | "debug";

export interface MapItOptions {
  /** "debug" shows the time and the answer key, for writing a key by ear. */
  mode: MapItMode;
  /** Address of the site's home, used to build result links. */
  siteRoot: string;
}

type VideoStatus = "loading" | "ready" | "failed";

/** How often the playhead is redrawn. */
const WATCH_MS = 100;
const BACK_SEC = 5;

export function MapIt(lesson: MapItLesson, options: MapItOptions): JSX.Element {
  const debug = options.mode === "debug";
  const onlyPiece = lesson.pieces.length === 1 ? lesson.pieces[0] : undefined;
  const [piece, setPiece] = createSignal<MapPiece | undefined>(onlyPiece);

  return (
    <main class="activity">
      <header class="activity-header">
        <h1>{lesson.title}</h1>
        <Show when={debug}>
          <p class="notice">Debug mode. The answer key is shown, and results made here are marked as test results.</p>
        </Show>
      </header>

      <section class="panel">
        <For each={lesson.intro}>{(paragraph) => <p>{paragraph}</p>}</For>
      </section>

      <Show
        when={piece()}
        keyed
        fallback={
          <section class="panel">
            <h2>{lesson.pickPrompt}</h2>
            <ul class={styles.pieces}>
              <For each={lesson.pieces}>
                {(candidate) => (
                  <li>
                    <button class="button" type="button" onClick={() => setPiece(candidate)}>
                      {candidate.title}
                    </button>
                  </li>
                )}
              </For>
            </ul>
          </section>
        }
      >
        {(chosen) => (
          <>
            <Show when={!onlyPiece}>
              <button class="link" type="button" onClick={() => setPiece(undefined)}>
                {lesson.pickPrompt}
              </button>
            </Show>
            {PieceMap(lesson, chosen, {
              debug,
              siteRoot: options.siteRoot,
              onAnother: onlyPiece ? undefined : () => setPiece(undefined),
            })}
          </>
        )}
      </Show>
    </main>
  );
}

interface PieceOptions {
  debug: boolean;
  siteRoot: string;
  /** Returns to the step where a piece is picked. Absent when the lesson has one piece. */
  onAnother?: () => void;
}

/** One piece: its player, its timeline and its list of sections. */
function PieceMap(lesson: MapItLesson, piece: MapPiece, options: PieceOptions): JSX.Element {
  const { debug } = options;
  const sections = sectionsOf(piece);
  const labels = labelsFor(lesson, piece);
  const labelName = (id: string) => labels.find((label) => label.id === id)?.name ?? id;
  // The key leaves out the lesson's version, so a corrected answer key does
  // not hand a student a second first check.
  const storageKey = lessonKey("map", lesson.id, piece.id, debug && "debug");
  const fresh = () => newProgress(newAttemptCode(), sections.length);
  const stored = loadStored<PieceProgress>(storageKey);

  // A signal read straight after it is written still gives the old value, so
  // the latest progress is also kept in a plain variable for the handlers.
  let current: PieceProgress = fitsPiece(stored, sections.length) ? stored : fresh();

  // ----- Screen state -----
  const [progress, setProgress] = createSignal<PieceProgress>(current);
  const [videoStatus, setVideoStatus] = createSignal<VideoStatus>("loading");
  const [blocked, setBlocked] = createSignal(false);
  const [playing, setPlaying] = createSignal(false);
  const [time, setTime] = createSignal(0);
  const [length, setLength] = createSignal(sections.at(-1)?.endSec ?? 0);

  const playingIndex = createMemo(() => sectionAt(sections, time()));
  const unlabelledCount = createMemo(() => unlabelled(progress().choices));

  let video: Video | undefined;
  let videoMount!: HTMLDivElement;

  const save = (next: PieceProgress) => {
    current = next;
    saveStored(storageKey, next);
    setProgress(next);
  };

  // ----- Sound -----

  const playFrom = (seconds: number) => {
    if (!video) return;
    setBlocked(false);
    video.playFrom(seconds);
    setTime(seconds);
  };

  const togglePlay = () => {
    if (!video) return;
    if (playing()) video.pause();
    else video.play();
  };

  const back = () => {
    if (!video) return;
    const to = Math.max(0, video.time() - BACK_SEC);
    video.seek(to);
    setTime(to);
  };

  onSettled(() => {
    let disposed = false;
    let stopWatching: (() => void) | undefined;
    const fail = () => {
      stopWatching?.();
      video?.destroy();
      video = undefined;
      setVideoStatus("failed");
    };
    createVideo(videoMount, {
      videoId: piece.source.id,
      title: piece.title,
      onBlocked: () => setBlocked(true),
      onState: (state) => {
        setPlaying(state === "playing" || state === "buffering");
        if (state === "playing") setBlocked(false);
      },
      onError: fail,
    })
      .then((player) => {
        if (disposed) {
          player.destroy();
          return;
        }
        video = player;
        setVideoStatus("ready");
        stopWatching = watchTime(
          player,
          (seconds) => {
            setTime(seconds);
            // The player learns the length only once the video has loaded.
            const total = player.duration();
            if (total > 0) setLength(Math.max(total, sections.at(-1)?.endSec ?? 0));
          },
          WATCH_MS,
        );
      })
      .catch(fail);

    return () => {
      disposed = true;
      stopWatching?.();
      video?.destroy();
    };
  });

  // ----- The results link -----

  /** Empty until there is a first check and a name. */
  const link = (name: string) => {
    const envelope = toEnvelope(lesson, piece, progress(), debug, name);
    return envelope ? resultUrl(envelope, options.siteRoot) : "";
  };

  // ----- Screen -----

  const percent = (seconds: number) => `${Math.min(100, (seconds / length()) * 100)}%`;
  const markOf = (index: number) => {
    const mark = progress().marks[index];
    if (mark == null) return undefined;
    return mark ? "right" : "wrong";
  };
  const ready = () => videoStatus() === "ready";

  return (
    <>
      <section class={styles.pinned} aria-label={piece.title}>
        <Show when={videoStatus() !== "failed"}>
          <div class={["song-frame", styles.frame]} ref={(element) => (videoMount = element)} />
        </Show>

        {/* A picture of the list below, and a shortcut for a mouse. The list is the real control. */}
        <div class={styles.timeline} aria-hidden="true">
          <For each={sections} keyed={false}>
            {(section, index) => (
              <div
                class={styles.block}
                style={{ left: percent(section().startSec), width: percent(section().endSec - section().startSec) }}
                data-labelled={progress().choices[index] ? "" : undefined}
                data-mark={markOf(index)}
                data-now={playingIndex() === index ? "" : undefined}
                onClick={() => playFrom(section().startSec)}
              >
                {index + 1}
              </div>
            )}
          </For>
          <div class={styles.playhead} style={{ left: percent(time()) }} />
        </div>

        <div class={styles.controls}>
          <button class="button primary" type="button" disabled={!ready()} onClick={togglePlay}>
            {playing() ? "Pause" : "Play"}
          </button>
          <button class="button" type="button" disabled={!ready()} onClick={back}>
            Back {BACK_SEC} seconds
          </button>
          <Show when={debug}>
            <span class={styles.readout}>
              <span>{clockWords(time())}</span>
              <span>{time().toFixed(1)}s</span>
            </span>
          </Show>
        </div>
      </section>

      <Show when={videoStatus() === "loading"}>
        <p class="hint">Loading the video…</p>
      </Show>
      <Show when={blocked()}>
        <p class="notice" role="status">
          Press play on the video to start it.
        </p>
      </Show>
      <Show when={videoStatus() === "failed"}>
        <p class="notice" role="status">
          The video could not be played here. You can{" "}
          <a href={watchUrl(piece.source.id)} target="_blank" rel="noopener">
            open it on YouTube
          </a>{" "}
          and label the sections by the times shown below
          {lesson.pieces.length > 1 ? ", or pick another one." : "."}
        </p>
      </Show>

      <details class={styles.definitions}>
        <summary>What do these labels mean?</summary>
        <dl>
          <For each={labels}>
            {(label) => (
              <>
                <dt>{label.name}</dt>
                <dd>{label.definition}</dd>
              </>
            )}
          </For>
        </dl>
      </details>

      <ol class={styles.entries}>
        <For each={sections} keyed={false}>
          {(section, index) => (
            <li class={styles.entry} data-now={playingIndex() === index ? "" : undefined}>
              <button
                class={styles.playFrom}
                type="button"
                disabled={!ready()}
                aria-label={`Play section ${index + 1}, from ${clockWords(section().startSec)}`}
                onClick={() => playFrom(section().startSec)}
              >
                <span class={styles.number}>{index + 1}</span>
                <span>{clockWords(section().startSec)}</span>
                <span aria-hidden="true">▶</span>
              </button>
              <select
                class={["text-field", styles.picker]}
                aria-label={`Label for section ${index + 1}`}
                disabled={progress().complete}
                onChange={(event) => save(choose(current, index, event.currentTarget.value || null))}
              >
                <option value="" selected={progress().choices[index] == null}>
                  Choose…
                </option>
                <For each={labels}>
                  {(label) => (
                    <option value={label.id} selected={progress().choices[index] === label.id}>
                      {label.name}
                    </option>
                  )}
                </For>
              </select>
              <span class={["mark", styles.markSlot]} data-mark={markOf(index)}>
                <Show when={markOf(index) === "right"}>
                  <span aria-hidden="true">✓ </span>Right
                </Show>
                <Show when={markOf(index) === "wrong"}>
                  <span aria-hidden="true">✕ </span>Not yet
                </Show>
              </span>
              <Show when={debug}>
                <p class={styles.answer}>
                  {clockWords(section().startSec)} to {clockWords(section().endSec)} · accepts{" "}
                  {section().accept.map(labelName).join(" or ")}
                </p>
              </Show>
            </li>
          )}
        </For>
      </ol>

      <section class="panel">
        <p role="status">
          <Show when={progress().checks > 0}>
            <strong>
              {progress().last ?? 0} of {sections.length} right.
            </strong>{" "}
          </Show>
          <Show when={progress().complete}>Every section is right.</Show>
          <Show when={!progress().complete && unlabelledCount() > 0}>
            {unlabelledCount() === 1
              ? "1 section still needs a label."
              : `${unlabelledCount()} sections still need a label.`}
          </Show>
          <Show when={!progress().complete && unlabelledCount() === 0}>
            <Show when={progress().checks > 0} fallback="Every section has a label.">
              Change the sections marked “Not yet”, then check again.
            </Show>
          </Show>
        </p>
        <Show when={!progress().complete}>
          <div class="actions">
            <button
              class="button primary"
              type="button"
              disabled={unlabelledCount() > 0}
              onClick={() => save(recordCheck(current, sections, Math.floor(Date.now() / 1000), lesson.contentVersion))}
            >
              Check
            </button>
          </div>
        </Show>
        <p class="hint">
          <Show
            when={progress().checks > 0}
            fallback="A check shows which sections are right. It does not give the answers."
          >
            Checks so far: {progress().checks}
          </Show>
        </p>
        <Show when={progress().checks > 0}>
          <HandIn
            linkFor={link}
            carries={
              progress().complete
                ? "your first check and your finished map"
                : "your first check and how far you have got. You can hand it in now, or keep going first"
            }
          />
        </Show>
        <Show when={progress().complete && options.onAnother}>
          <div class="actions">
            <button class="button" type="button" onClick={() => options.onAnother?.()}>
              Map another one
            </button>
          </div>
        </Show>
        <Show when={debug}>
          <button
            class="link"
            type="button"
            onClick={() => {
              removeStored(storageKey);
              current = fresh();
              setProgress(current);
            }}
          >
            Clear this piece
          </button>
        </Show>
      </section>
    </>
  );
}
