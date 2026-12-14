/**
 * The stage: the pitch strip, the student's live tone and a take in
 * progress. Plain TypeScript, outside the screen's reactive state. It writes
 * the strip's position straight to the page on every frame, and tells the
 * screen only what changes its words.
 *
 * A take keeps time by the page's clock, with each input event's own time
 * stamp. The clicks are scheduled on the audio clock from the same start.
 */
import type { PlayItLesson, VoiceSettings } from "../../foundation/lesson";
import type { LiveTone, ToneEngine } from "../../foundation/tone";
import type { Path } from "./path";
import { aheadBy, barSeconds } from "./rules";
import { listenToStrip, type StripSource, type StripState } from "./strip-input";
import { createTake, type RunKind, type Take, type TakeView } from "./take";
import { heightWords } from "./words";

export interface StageParts {
  strip: HTMLElement;
  /** The line that shows where the pitch is. */
  mark: HTMLElement;
  /** The faint line a practice climb follows. */
  guide: HTMLElement;
  /** Flashes on every beat. */
  light: HTMLElement;
  /** Debug mode: where the raw numbers are written. */
  readout?: HTMLElement;
}

export interface RunEnd {
  kind: RunKind;
  practice: boolean;
  view: TakeView;
  /** The take as kept. Empty for the bars counted with nothing in them. */
  path: Path;
  /** Where the pitch was when the take ended. */
  position: number;
}

export interface StageEvents {
  /** Called on every frame of a run. Give the screen only what it shows in words. */
  onView(view: TakeView): void;
  onEnd(end: RunEnd): void;
  onSource(source: StripSource): void;
}

export interface Stage {
  /** Sets the voice of the live tone. */
  setVoice(voice: VoiceSettings): void;
  /** Lets the student play the strip freely, with nothing counted or kept. */
  open(on: boolean): void;
  /** Starts a run: a count-in, then the bars. A practice run is told apart only by the screen. */
  start(kind: RunKind, practice: boolean): void;
  /** Stops a run with no outcome. */
  stop(): void;
  dispose(): void;
}

/** A moment before the first click, so the sound system has the clicks in hand. */
const LEAD_SEC = 0.15;

interface Run {
  kind: RunKind;
  practice: boolean;
  take: Take;
  /** When the count-in begins, on the performance.now() clock. */
  startMs: number;
  stopClicks: () => void;
  /** The bar and beat last shown, so the light flashes once per beat. */
  beatShown: string;
}

export function createStage(lesson: PlayItLesson, engine: ToneEngine, parts: StageParts, events: StageEvents): Stage {
  const { take: shape, sound } = lesson;
  let voice: VoiceSettings | undefined;
  let tone: LiveTone | undefined;
  let isOpen = false;
  let run: Run | undefined;
  let frame = 0;
  let wasSounding = false;
  /** What is on the page now, so the page is written only when it changes. */
  let shown = { percent: -1, sounding: false, guide: "" };

  /** The live tone, made the first time it is needed once the sound system is awake. */
  const liveTone = (): LiveTone | undefined => {
    if (!tone && voice) tone = engine.live(voice, lesson.instrument, sound.ownLevel);
    return tone;
  };

  const draw = (state: StripState) => {
    const percent = Math.round(state.position * 1000) / 10;
    if (percent !== shown.percent) {
      parts.mark.style.top = `${100 - percent}%`;
      parts.strip.setAttribute("aria-valuenow", String(Math.round(percent)));
      parts.strip.setAttribute("aria-valuetext", heightWords(state.position));
    }
    if (state.sounding !== shown.sounding) parts.strip.toggleAttribute("data-sounding", state.sounding);
    shown = { ...shown, percent, sounding: state.sounding };
  };

  const drawGuide = (view: TakeView | undefined) => {
    const guided = run?.practice && run.kind === "climb" && view?.phase === "playing";
    const top = guided ? `${(100 * (1 - view.elapsed / shape.bars)).toFixed(1)}%` : "";
    if (top === shown.guide) return;
    parts.guide.hidden = top === "";
    parts.guide.style.top = top;
    shown = { ...shown, guide: top };
  };

  /** Restarts a CSS animation on the light: the visual half of every beat. */
  const flash = (strong: boolean) => {
    const className = strong ? "flash-strong" : "flash";
    parts.light.classList.remove("flash", "flash-strong");
    void parts.light.offsetWidth;
    parts.light.classList.add(className);
  };

  const writeReadout = (view: TakeView, state: StripState) => {
    if (!parts.readout || !run) return;
    const soFar = run.take.soFar();
    const playing = view.phase === "playing";
    const since = (bar: number | undefined) =>
      bar === undefined || !playing ? "-" : `${((view.elapsed - bar) * barSeconds(shape)).toFixed(1)} s`;
    const moment = { bar: view.elapsed, position: state.position, sounding: state.sounding };
    parts.readout.textContent = [
      `phase      ${view.phase} (${run.kind}${run.practice ? ", practice" : ""})`,
      `sounding   ${state.sounding ? "yes" : "no"}`,
      `position   ${state.position.toFixed(3)}`,
      `time       ${playing ? (view.elapsed / shape.bars).toFixed(3) : "-"}`,
      `ahead by   ${playing ? aheadBy(moment, shape).toFixed(3) : "-"}`,
      `highest    ${soFar.highest.toFixed(3)}`,
      `rushing    ${since(soFar.rushingSince)}`,
      `silent     ${since(soFar.silentSince)}`,
    ].join("\n");
  };

  const finish = (view: TakeView) => {
    if (!run) return;
    const ended = run;
    run = undefined;
    ended.stopClicks();
    const position = input.state().position;
    input.release();
    liveTone()?.stop();
    liveTone()?.level(sound.ownLevel);
    drawGuide(undefined);
    events.onView(view);
    events.onEnd({ kind: ended.kind, practice: ended.practice, view, path: ended.take.path(), position });
  };

  /** Shows one moment of a run, and ends the run when the take says it is over. */
  const show = (view: TakeView, state: StripState) => {
    if (!run) return;
    const beat = `${view.phase}:${view.bar}:${view.beat}`;
    if (beat !== run.beatShown && view.beat > 0 && (view.phase === "count-in" || view.phase === "playing")) {
      run.beatShown = beat;
      flash(view.beat === 1 || view.phase === "count-in");
    }
    if (run.kind === "climb" && view.phase === "playing") {
      // The tone grows louder as the bars pass.
      const { from, to } = sound.climbLevel;
      liveTone()?.level(from + (to - from) * (view.elapsed / shape.bars));
    }
    drawGuide(view);
    writeReadout(view, state);
    if (view.phase === "done" || view.phase === "ruined") finish(view);
    else events.onView(view);
  };

  const onChange = (state: StripState, timeMs: number) => {
    const live = liveTone();
    live?.pitch(state.position);
    // The note starts from the input event itself, not on the next screen frame.
    if (state.sounding !== wasSounding) {
      wasSounding = state.sounding;
      if (state.sounding) live?.start();
      else live?.stop();
    }
    // An event's time stamp is never taken to be later than now, in case a browser's two clocks disagree.
    const at = Math.min(timeMs, performance.now());
    if (run) show(run.take.update((at - run.startMs) / 1000, state.position, state.sounding), state);
    draw(state);
  };

  const input = listenToStrip({
    strip: parts.strip,
    controls: lesson.controls,
    // The bars counted with nothing in them are listened to, not played.
    enabled: () => (run ? run.kind !== "empty" : isOpen),
    onChange,
    onSource: (source) => events.onSource(source),
  });

  const tick = () => {
    frame = requestAnimationFrame(tick);
    const state = input.state();
    if (run) show(run.take.update((performance.now() - run.startMs) / 1000, state.position, state.sounding), state);
    draw(state);
    if (!run && !isOpen) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  };
  const wakeLoop = () => {
    if (frame === 0) frame = requestAnimationFrame(tick);
  };

  const beats = (): { atSec: number; strong: boolean }[] => {
    const beatSec = barSeconds(shape) / shape.beatsPerBar;
    const countIn = shape.countInBars * shape.beatsPerBar;
    return Array.from({ length: countIn + shape.bars * shape.beatsPerBar }, (_, beat) => ({
      atSec: beat * beatSec,
      strong: beat < countIn || (beat - countIn) % shape.beatsPerBar === 0,
    }));
  };

  /** Locking the phone or switching apps ruins a take cleanly. */
  const onHidden = () => {
    if (document.hidden && run) finish(run.take.leave());
  };
  document.addEventListener("visibilitychange", onHidden);

  draw(input.state());

  return {
    setVoice(next) {
      voice = next;
      tone?.dispose();
      tone = undefined;
      wasSounding = false;
      input.release();
    },
    open(on) {
      isOpen = on;
      if (on) wakeLoop();
      else if (!run) input.release();
    },
    start(kind, practice) {
      if (run) run.stopClicks();
      engine.stopAll();
      input.release();
      // A climb starts from the bottom of the range.
      if (kind === "climb") input.moveTo(0);
      liveTone()?.level(kind === "climb" ? sound.climbLevel.from : sound.ownLevel);
      run = {
        kind,
        practice,
        take: createTake(kind, lesson, input.state().position),
        startMs: performance.now() + LEAD_SEC * 1000,
        stopClicks: engine.clicks(beats(), LEAD_SEC),
        beatShown: "",
      };
      wakeLoop();
    },
    stop() {
      if (!run) return;
      run.stopClicks();
      run = undefined;
      input.release();
      liveTone()?.stop();
      liveTone()?.level(sound.ownLevel);
      drawGuide(undefined);
    },
    dispose() {
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", onHidden);
      run?.stopClicks();
      run = undefined;
      input.stop();
      tone?.dispose();
    },
  };
}
