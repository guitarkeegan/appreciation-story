/**
 * The teacher's video player in the lesson builder: loads a video, plays a
 * clip of it from its start time to its stop time, and reports when play is
 * blocked or fails.
 *
 * Plain TypeScript, outside the screen's reactive state. What the screen needs
 * to show is reported through the events given at creation. Whether the clip
 * is sounding is kept in a plain variable, so a tap can read it at once.
 */
import { unlockAudio } from "../../../foundation/audio";
import { createVideo, type Video } from "../../../foundation/video";
import settings from "./builder-settings.json";

export type VideoStatus = "none" | "loading" | "ready" | "failed";
/** Why a clip is played: to hear it, or to tap along with it. */
export type ClipMode = "clip" | "tapping";

/** One play of the clip. Times are in seconds. */
export interface ClipRun {
  mode: ClipMode;
  start: number;
  stop: number;
  /** The clip reached its stop time, or was paused or ended on the way. */
  onEnd?: () => void;
  /** The video started playing again while the clip was sounding, as after a click on it. */
  onResumed?: () => void;
}

export interface ClipPlayerEvents {
  onStatus: (status: VideoStatus) => void;
  /** A clip started, with its mode, or stopped, with undefined. */
  onPlaying: (mode: ClipMode | undefined) => void;
  /** True when the browser will not start the video without a press on the video itself. */
  onBlocked: (blocked: boolean) => void;
  /** The clip was asked to play and the video ended without ever reaching it. */
  onNeverStarted: () => void;
}

export interface ClipPlayer {
  /** Replaces the video with another, or with none. */
  load(videoId: string | undefined): void;
  /**
   * Plays a clip from its start and stops it at its stop time. Must be called
   * from a tap or click. False when there is no video ready or no clip to play.
   */
  play(run: ClipRun): boolean;
  stop(): void;
  /** The player's position in seconds. Undefined when no video is ready. */
  time(): number | undefined;
  /** True while a clip in this mode is sounding: inside the clip and not stalled. */
  sounding(mode: ClipMode): boolean;
  destroy(): void;
}

const POLL_MS = 40;

/** `mount` is asked for only when a video loads, so it may be an element the screen has yet to draw. */
export function createClipPlayer(mount: () => HTMLElement, events: ClipPlayerEvents): ClipPlayer {
  const rules = settings.clipPlayer;
  let video: Video | undefined;
  let poll: ReturnType<typeof setInterval> | undefined;
  let current: ClipRun | undefined;
  let sounding = false;
  /** Counts loads, so a video that arrives after it was replaced is thrown away. */
  let loads = 0;

  const stop = () => {
    clearInterval(poll);
    poll = undefined;
    current = undefined;
    sounding = false;
    video?.pause();
    events.onBlocked(false);
    events.onPlaying(undefined);
  };

  const drop = () => {
    stop();
    video?.destroy();
    video = undefined;
  };

  const load = (videoId: string | undefined) => {
    const thisLoad = ++loads;
    drop();
    if (!videoId) {
      mount().replaceChildren();
      events.onStatus("none");
      return;
    }
    events.onStatus("loading");
    const fail = () => {
      if (thisLoad !== loads) return;
      drop();
      mount().replaceChildren();
      events.onStatus("failed");
    };
    createVideo(mount(), {
      videoId,
      title: "The video for this lesson",
      controls: true,
      onBlocked: () => events.onBlocked(true),
      onState: (state) => {
        if (state === "playing" && sounding) current?.onResumed?.();
      },
      onError: fail,
    })
      .then((player) => {
        if (thisLoad !== loads) {
          player.destroy();
          return;
        }
        video = player;
        events.onStatus("ready");
      })
      .catch(fail);
  };

  const play = (run: ClipRun): boolean => {
    const player = video;
    if (!player || !(run.stop > run.start)) return false;
    unlockAudio();
    stop();
    current = run;
    events.onPlaying(run.mode);
    player.playFrom(run.start);
    const askedAt = performance.now();
    // The player may still report where it was before the seek, so the clip
    // counts as playing only once the player is inside it.
    let inside = false;
    poll = setInterval(() => {
      const state = player.state();
      const position = player.time();
      if (state === "playing" && position >= run.start - rules.seekSlackSec && position < run.stop) {
        inside = true;
        events.onBlocked(false);
      }
      // The clip is sounding only while the song plays, not while it is stalled.
      sounding = inside && state === "playing";
      if (inside && (position >= run.stop || state === "ended" || state === "paused")) {
        stop();
        run.onEnd?.();
      } else if (!inside && state === "ended" && performance.now() - askedAt > rules.giveUpStartingAfterMs) {
        stop();
        events.onNeverStarted();
      }
    }, POLL_MS);
    return true;
  };

  return {
    load,
    play,
    stop,
    time: () => video?.time(),
    sounding: (mode) => sounding && current?.mode === mode,
    destroy: () => {
      loads++;
      drop();
    },
  };
}
