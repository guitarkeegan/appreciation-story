/**
 * The "Feel it" mechanic: the student taps along with a lead-in (a song in an
 * embedded video, or a click track), then keeps tapping alone when it stops.
 * Only the taps made alone are scored.
 *
 * Everything about a particular lesson comes from its data file. Tap timing
 * is handled in plain variables and DOM calls, outside the screen's reactive
 * state, so drawing the screen can never delay a tap.
 */
import { createSignal, For, Match, onSettled, Show, Switch } from "solid-js";
import type { JSX } from "@solidjs/web";
import { playClick, unlockAudio } from "../../foundation/audio";
import { copyText } from "../../foundation/copy";
import type { FeelItLesson } from "../../foundation/lesson";
import { cleanName, MAX_NAME_LENGTH, newAttemptCode, resultUrl } from "../../foundation/result-link";
import { loadStored, loadStudentName, saveStored, saveStudentName } from "../../foundation/storage";
import { listenForTaps } from "../../foundation/tap-input";
import { createVideo, watchUrl, type Video } from "../../foundation/video";
import { ScoreLines, TempoChart } from "./ResultParts";
import {
  beatMs,
  checkGap,
  gapsOf,
  isBetter,
  missedDeadline,
  scoreTake,
  tapsNeeded,
  type RuinReason,
} from "./scoring";
import { summarize, toEnvelope, type LeadIn, type Progress, type TakeSummary } from "./summary";
import { RUIN_WORDS, verdictWords } from "./words";
import styles from "./FeelIt.module.css";

type Phase = "ready" | "running" | "practiceDone" | "ruined" | "result";
type Status = "starting" | "listen" | "along" | "solo";
type VideoStatus = "loading" | "ready" | "failed";

/** One run through the lead-in and, if scored, the solo taps. */
interface Run {
  scored: boolean;
  leadIn: LeadIn;
  /** When the lead-in stopped, on the performance.now() clock. */
  stopAt: number;
  lastTap: number;
  /** Taps made during the lead-in. Never scored; shown in debug mode. */
  along: number[];
  /** Taps made alone. These are the take. */
  solo: number[];
}

export type FeelItMode = "student" | "debug" | "tryout";

/** Added to where takes are counted, so debug and try-out takes keep their own count. */
const STORAGE_SUFFIX: Record<FeelItMode, string> = { student: "", debug: ":debug", tryout: ":test" };

export interface FeelItOptions {
  /**
   * Who is playing. "debug" shows raw numbers, for tuning a lesson's settings.
   * "tryout" is a teacher trying out a lesson in the builder. Results from
   * both are marked as test results, and their takes are counted apart.
   */
  mode: FeelItMode;
  /**
   * The heading level of the lesson's title: 2 where the activity is shown
   * inside a page that has its own top heading. 1 if left out.
   */
  titleLevel?: 1 | 2;
  /** Address of the site's home, used to build result links. */
  siteRoot: string;
  /** A line shown under the title, such as who made the lesson. */
  notice?: string;
  /**
   * For a teacher-made lesson, its settings as they sit in its lesson link.
   * They travel in the result, so the result shows which lesson it came from.
   */
  settings?: object;
}

/** How long to wait for the song to start before asking for a tap on the video. */
const BLOCKED_AFTER_MS = 2500;
/** Allowance for a tap that is on time but delivered a little late. */
const DELIVERY_GRACE_MS = 40;
const POLL_MS = 40;
const CLICK_START_DELAY_MS = 500;

export function FeelIt(lesson: FeelItLesson, options: FeelItOptions): JSX.Element {
  const { take, video: song, scores, ruin } = lesson;
  const beat = beatMs(take.targetBpm);
  const needed = tapsNeeded(take);
  const debug = options.mode === "debug";
  const marked = options.mode !== "student";
  const storageKey = `progress:${lesson.id}:v${lesson.contentVersion}${STORAGE_SUFFIX[options.mode]}`;

  // ----- Screen state -----
  const [phase, setPhase] = createSignal<Phase>("ready");
  const [status, setStatus] = createSignal<Status>("starting");
  const [leadIn, setLeadIn] = createSignal<LeadIn>("song");
  const [videoStatus, setVideoStatus] = createSignal<VideoStatus>("loading");
  const [blocked, setBlocked] = createSignal(false);
  const [practising, setPractising] = createSignal(false);
  const [barNow, setBarNow] = createSignal(0);
  const [beatNow, setBeatNow] = createSignal(0);
  const [ruinReason, setRuinReason] = createSignal<RuinReason>("missed");
  const [lastTake, setLastTake] = createSignal<TakeSummary>();
  const startingProgress: Progress = loadStored<Progress>(storageKey) ?? { code: newAttemptCode(), takes: 0 };
  const [progress, setProgress] = createSignal<Progress>(startingProgress);
  const [copyState, setCopyState] = createSignal<"idle" | "copied" | "manual">("idle");
  const [typedName, setTypedName] = createSignal(loadStudentName());
  const [debugLines, setDebugLines] = createSignal<string[]>([]);

  // ----- Timing state, kept out of the reactive system -----
  let current: Progress = startingProgress;
  let currentLeadIn: LeadIn = "song";
  let running = false;
  let run: Run | undefined;
  let video: Video | undefined;
  let pad!: HTMLButtonElement;
  let light!: HTMLDivElement;
  let videoMount!: HTMLDivElement;
  let panelHeading: HTMLHeadingElement | undefined;
  let linkField: HTMLInputElement | undefined;
  const timers = new Set<ReturnType<typeof setTimeout>>();
  let poll: ReturnType<typeof setInterval> | undefined;
  let missedTimer: ReturnType<typeof setTimeout> | undefined;

  const later = (fn: () => void, ms: number) => {
    const id = setTimeout(() => {
      timers.delete(id);
      fn();
    }, ms);
    timers.add(id);
  };

  const stopEverything = () => {
    for (const id of timers) clearTimeout(id);
    timers.clear();
    clearInterval(poll);
    clearTimeout(missedTimer);
    video?.pause();
    video?.setVolume(100);
    running = false;
    run = undefined;
    setBlocked(false);
  };

  /** Restarts a CSS animation on an element: the visual half of every beat. */
  const pulse = (element: HTMLElement, className: string) => {
    element.classList.remove(className);
    void element.offsetWidth;
    element.classList.add(className);
  };

  const saveProgress = (next: Progress) => {
    current = next;
    saveStored(storageKey, next);
    setProgress(next);
  };

  const show = (next: Phase) => {
    setPhase(next);
    // Focus goes to the new panel's heading, not a button, so a student who
    // is still tapping the space bar cannot start another take by accident.
    if (next !== "running") later(() => panelHeading?.focus(), 60);
  };

  // ----- A run -----

  const start = (scored: boolean) => {
    unlockAudio();
    stopEverything();
    run = { scored, leadIn: currentLeadIn, stopAt: Infinity, lastTap: -Infinity, along: [], solo: [] };
    running = true;
    if (scored) saveProgress({ ...current, takes: current.takes + 1 });
    setPractising(!scored);
    setBarNow(0);
    setBeatNow(0);
    setCopyState("idle");
    setPhase("running");
    if (run.leadIn === "song" && video) startSong(video);
    else startClicks();
    later(() => pad.focus({ preventScroll: true }), 60);
  };

  const startSong = (player: Video) => {
    setStatus("starting");
    player.setVolume(100);
    player.playFrom(song.startSec);
    later(() => {
      if (player.state() !== "playing" && player.state() !== "buffering") setBlocked(true);
    }, BLOCKED_AFTER_MS);

    // The player reports its position in steps, so the position between
    // reports is estimated from the clock.
    let reported = -1;
    let reportedAt = 0;
    poll = setInterval(() => {
      // A stop time past the end of the video: the song is over, so go on.
      // "Ended" can be left over from the last run until this one has played.
      if (player.state() === "ended" && reported >= 0) endLeadIn();
      if (player.state() !== "playing") return;
      setBlocked(false);
      const now = performance.now();
      const raw = player.time();
      if (raw !== reported) {
        reported = raw;
        reportedAt = now;
      }
      const position = reported + Math.min(now - reportedAt, 500) / 1000;
      setStatus(position >= song.cueSec ? "along" : "listen");
      const untilStopMs = (song.stopSec - position) * 1000;
      if (untilStopMs <= 0) {
        endLeadIn();
      } else if (untilStopMs < song.fadeMs) {
        player.setVolume((untilStopMs / song.fadeMs) * 100);
      }
    }, POLL_MS);
  };

  const startClicks = () => {
    setStatus("along");
    const clicks = take.clickBars * take.beatsPerBar;
    for (let i = 0; i < clicks; i++) {
      const delay = CLICK_START_DELAY_MS + i * beat;
      const beatInBar = i % take.beatsPerBar;
      playClick(beatInBar === 0 ? "downbeat" : "beat", delay);
      later(() => {
        setBeatNow(beatInBar + 1);
        pulse(light, beatInBar === 0 ? "flash-strong" : "flash");
      }, delay);
    }
    // The first tap alone is due one beat after the last click.
    later(endLeadIn, CLICK_START_DELAY_MS + (clicks - 1) * beat + beat / 2);
  };

  const endLeadIn = () => {
    if (!run) return;
    clearInterval(poll);
    video?.pause();
    later(() => video?.setVolume(100), 300);
    run.stopAt = performance.now();
    setBeatNow(0);
    if (!run.scored) {
      finishPractice();
      return;
    }
    setStatus("solo");
    armMissedBeat(Math.max(run.lastTap, run.stopAt));
  };

  const armMissedBeat = (since: number) => {
    clearTimeout(missedTimer);
    const wait = missedDeadline(since, take.targetBpm, ruin) - performance.now() + DELIVERY_GRACE_MS;
    missedTimer = setTimeout(() => ruinTake("missed"), Math.max(wait, 0));
  };

  const onTap = (timeMs: number) => {
    pulse(pad, "pulse");
    playClick("tap");
    if (!run) return;
    if (timeMs < run.stopAt) {
      run.along.push(timeMs);
      run.lastTap = timeMs;
      return;
    }
    if (!run.scored) return;
    const previous = run.solo[run.solo.length - 1];
    run.solo.push(timeMs);
    if (previous !== undefined) {
      const reason = checkGap(timeMs - previous, take.targetBpm, ruin);
      if (reason) {
        ruinTake(reason);
        return;
      }
    }
    setBarNow(Math.floor((run.solo.length - 1) / take.beatsPerBar) + 1);
    if (run.solo.length === needed) finishTake(run);
    else armMissedBeat(timeMs);
  };

  const ruinTake = (reason: RuinReason) => {
    if (!run?.scored) return;
    setDebugLines(debugReport(run));
    stopEverything();
    setRuinReason(reason);
    show("ruined");
  };

  const finishPractice = () => {
    if (run) setDebugLines(debugReport(run));
    stopEverything();
    show("practiceDone");
  };

  const finishTake = (finished: Run) => {
    const score = scoreTake(finished.solo, take, scores);
    const summary = summarize(score, finished.leadIn);
    setDebugLines([
      ...debugReport(finished),
      `Average ${score.avgBpm.toFixed(2)} bpm, ${score.tempoErrorPct.toFixed(2)}% from target`,
      `Steadiness ${score.steadinessPct.toFixed(2)}%, drift ${score.driftPct.toFixed(2)}%`,
    ]);
    stopEverything();
    const rank = (candidate: TakeSummary) => ({ passed: candidate.p === 1, steadinessPct: candidate.s });
    const best = current.best && !isBetter(rank(summary), rank(current.best)) ? current.best : summary;
    saveProgress({
      ...current,
      t: Math.floor(Date.now() / 1000),
      first: current.first ?? summary,
      best,
    });
    setLastTake(summary);
    show("result");
  };

  /** Raw numbers for tuning the lesson's settings by playing. */
  const debugReport = (finished: Run): string[] => {
    const lines: string[] = [];
    const usable = gapsOf(finished.along).filter((gap) => checkGap(gap, take.targetBpm, ruin) === null);
    if (usable.length > 0) {
      const average = usable.reduce((sum, gap) => sum + gap, 0) / usable.length;
      lines.push(
        `Tapping along: ${(60_000 / average).toFixed(1)} bpm over ${usable.length} gaps (use this to calibrate the target)`,
      );
    }
    if (finished.solo.length > 1) {
      lines.push(`Solo gaps (ms): ${gapsOf(finished.solo).map((gap) => gap.toFixed(0)).join(", ")}`);
    }
    return lines;
  };

  // ----- The results link -----

  const name = () => cleanName(typedName());

  /** Empty until the student has typed a name. */
  const link = () => {
    const envelope = toEnvelope(lesson, progress(), marked, name(), options.settings);
    return envelope ? resultUrl(envelope, options.siteRoot) : "";
  };

  const typeName = (typed: string) => {
    setTypedName(typed);
    saveStudentName(cleanName(typed));
    // A link copied before this change carries the old name.
    setCopyState("idle");
  };

  const copyLink = async () => {
    if (await copyText(link())) {
      setCopyState("copied");
    } else {
      // Clipboard access can be refused; show the link to copy by hand.
      setCopyState("manual");
      later(() => linkField?.select(), 60);
    }
  };

  // ----- Set-up once the screen exists -----

  onSettled(() => {
    const stopListening = listenForTaps({
      pad,
      debounceMs: lesson.tap.debounceMs,
      enabled: () => running,
      onTap,
    });

    const onHidden = () => {
      if (!document.hidden || !run) return;
      if (run.scored) ruinTake("left");
      else finishPractice();
    };
    document.addEventListener("visibilitychange", onHidden);

    let disposed = false;
    createVideo(videoMount, {
      videoId: song.id,
      title: song.title,
      onBlocked: () => setBlocked(true),
      onState: (state) => {
        // A tap on the video moves keyboard focus into it; bring it back.
        if (state === "playing" && running) pad.focus({ preventScroll: true });
      },
      onError: () => failVideo(),
    })
      .then((player) => {
        if (disposed) {
          player.destroy();
          return;
        }
        video = player;
        setVideoStatus("ready");
      })
      .catch(() => failVideo());

    return () => {
      disposed = true;
      stopListening();
      document.removeEventListener("visibilitychange", onHidden);
      stopEverything();
      video?.destroy();
    };
  });

  const failVideo = () => {
    video = undefined;
    setVideoStatus("failed");
    chooseLeadIn("click");
    if (run?.leadIn === "song") {
      stopEverything();
      show("ready");
    }
  };

  const chooseLeadIn = (next: LeadIn) => {
    currentLeadIn = next;
    setLeadIn(next);
  };

  // ----- Screen -----

  const takeNumber = () => progress().takes + 1;
  const heading = (text: () => string) => (
    <h2 tabindex="-1" ref={(element) => (panelHeading = element)}>
      {text()}
    </h2>
  );
  const startButtons = (primaryFirst: boolean) => (
    <div class="actions">
      <button class={["button", { primary: primaryFirst }]} type="button" onClick={() => start(true)}>
        Start take {takeNumber()}
      </button>
      <button class={["button", { primary: !primaryFirst }]} type="button" onClick={() => start(false)}>
        Practice first
      </button>
    </div>
  );

  return (
    <main class="activity">
      <header class="activity-header">
        <Show when={options.titleLevel === 2} fallback={<h1>{lesson.title}</h1>}>
          <h2 class="activity-title">{lesson.title}</h2>
        </Show>
        <Show when={options.notice}>
          <p class="hint">{options.notice}</p>
        </Show>
        <Show when={debug}>
          <p class="notice">Debug mode. Results made here are marked as test results.</p>
        </Show>
      </header>

      <Show when={debug && phase() !== "running"}>
        <section class={["panel", styles.debug]} aria-label="Debug numbers">
          <h3>Debug numbers from your last run</h3>
          <Show when={debugLines().length > 0} fallback={<p>None yet. They appear here after a practice or a take.</p>}>
            <ul>
              <For each={debugLines()}>{(line) => <li>{line}</li>}</For>
            </ul>
          </Show>
          <p class="hint">
            Target {take.targetBpm} bpm, {take.bars} bars of {take.beatsPerBar}, song stops at {song.stopSec}s.
          </p>
        </section>
      </Show>

      <section
        class="song"
        aria-label="The song"
        hidden={leadIn() !== "song" || phase() === "result" || videoStatus() === "failed"}
      >
        <div class="song-frame" ref={(element) => (videoMount = element)} />
        <Show when={videoStatus() === "loading"}>
          <p class="hint">Loading the song…</p>
        </Show>
        <Show when={blocked()}>
          <p class="notice" role="status">
            Press play on the video to start the song.
          </p>
        </Show>
      </section>

      <Show when={videoStatus() === "failed"}>
        <p class="notice" role="status">
          The song could not be played here. You can{" "}
          <a href={watchUrl(song.id)} target="_blank" rel="noopener">
            open it on YouTube
          </a>{" "}
          to hear it, then do the activity with a click track.
        </p>
      </Show>

      <Switch>
        <Match when={phase() === "ready"}>
          <section class="panel">
            {heading(() => "Before you start")}
            <For each={lesson.intro}>{(paragraph) => <p>{paragraph}</p>}</For>
            <p>
              You will tap {needed} beats on your own: {take.bars} bars of {take.beatsPerBar}. Tap with
              any letter key, or the tap pad.
            </p>
            {startButtons(false)}
            <Show when={videoStatus() !== "failed"}>
              <p class="hint">
                <Show
                  when={leadIn() === "song"}
                  fallback={
                    <button class="link" type="button" onClick={() => chooseLeadIn("song")}>
                      Use the song instead of the click track
                    </button>
                  }
                >
                  <button class="link" type="button" onClick={() => chooseLeadIn("click")}>
                    Can't play or hear the song? Use a flashing click track instead
                  </button>
                </Show>
              </p>
            </Show>
          </section>
        </Match>

        <Match when={phase() === "running"}>
          <section class={["panel", styles.live]}>
            <p class={styles.status} role="status" aria-live="polite">
              <Switch>
                <Match when={status() === "starting"}>Starting the song…</Match>
                <Match when={status() === "listen"}>Listen for the beat…</Match>
                <Match when={status() === "along" && leadIn() === "song"}>Tap along with the beat</Match>
                <Match when={status() === "along"}>Tap along with the click</Match>
                <Match when={status() === "solo"}>Keep going on your own</Match>
              </Switch>
            </p>
            <p class={styles.counter}>
              <Show
                when={status() === "solo"}
                fallback={
                  <Show when={beatNow() > 0} fallback={practising() ? "Practice: nothing is scored" : " "}>
                    Beat {beatNow()}
                  </Show>
                }
              >
                <Show when={barNow() > 0} fallback={`${take.bars} bars to go`}>
                  Bar {barNow()} of {take.bars}
                </Show>
              </Show>
            </p>
            <button class="link" type="button" onClick={() => (stopEverything(), show("ready"))}>
              Stop
            </button>
          </section>
        </Match>

        <Match when={phase() === "practiceDone"}>
          <section class="panel">
            {heading(() => "Practice over")}
            <p>That was practice, so nothing was scored. In the take, keep tapping when the music stops.</p>
            {startButtons(true)}
          </section>
        </Match>

        <Match when={phase() === "ruined"}>
          <section class="panel">
            {heading(() => "Take ruined")}
            <p class="verdict fail">
              <span aria-hidden="true">✕ </span>
              {RUIN_WORDS[ruinReason()]}
            </p>
            {startButtons(true)}
          </section>
        </Match>

        <Match when={phase() === "result"}>
          <section class="panel">
            {heading(() => `Take ${progress().takes} complete`)}
            <Show when={lastTake()}>
              {(done) => (
                <>
                  <p class={["verdict", { pass: done().p === 1, fail: done().p === 0 }]}>
                    <span aria-hidden="true">{done().p ? "✓ " : "✕ "}</span>
                    {verdictWords(done())}
                  </p>
                  <ScoreLines take={done()} targetBpm={take.targetBpm} rules={scores} />
                  <TempoChart bars={done().bars ?? []} targetBpm={take.targetBpm} />
                </>
              )}
            </Show>

            <div class={styles.handin}>
              <h3>Hand it in</h3>
              <p>
                Type your name, then copy your result link and paste it into your Canvas assignment. The link
                carries your name, your first take and your best take.
              </p>
              <label class="field">
                <span>Your name, as it appears in Canvas</span>
                <input
                  class="text-field"
                  type="text"
                  autocomplete="name"
                  autocapitalize="words"
                  spellcheck="false"
                  maxlength={MAX_NAME_LENGTH}
                  value={typedName()}
                  onInput={(event) => typeName(event.currentTarget.value)}
                />
              </label>
              <p class="hint">Your name is kept on this device and in your link, and nowhere else.</p>
              <div class="actions">
                <button class="button primary" type="button" disabled={!link()} onClick={copyLink}>
                  Copy result link
                </button>
                <Show when={link()}>
                  <a class="button" href={link()} target="_blank" rel="noopener">
                    See the result page
                  </a>
                </Show>
              </div>
              <p class="hint" role="status">
                <Show when={!link()}>Type your name to get your link.</Show>
                <Show when={copyState() === "copied"}>Copied. Paste it into Canvas.</Show>
                <Show when={copyState() === "manual"}>Copying was blocked. Select the link below and copy it.</Show>
              </p>
              <Show when={copyState() === "manual"}>
                <input
                  class="link-field"
                  type="text"
                  readonly
                  aria-label="Result link"
                  value={link()}
                  ref={(element) => (linkField = element)}
                />
              </Show>
            </div>

            <h3>Play again</h3>
            <p>You can take it as many times as you like. Your best take is the one that counts.</p>
            {startButtons(true)}
          </section>
        </Match>
      </Switch>

      <div class={styles.stage} hidden={phase() !== "running"}>
        <div class={styles.light} ref={(element) => (light = element)} aria-hidden="true" hidden={leadIn() !== "click"} />
        <button class="tap-pad" type="button" ref={(element) => (pad = element)}>
          Tap
        </button>
      </div>

    </main>
  );
}
