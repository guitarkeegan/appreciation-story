/**
 * Embedded video: YouTube's player and its scripting interface, loaded from
 * the privacy-enhanced address. Commercial music plays only through this.
 *
 * The page must send a referrer, or the player returns error 153. Do not add
 * a "no-referrer" policy to pages that embed video.
 */

import type { SoundSource } from "./sound-source";

const API_SRC = "https://www.youtube.com/iframe_api";
const PRIVACY_HOST = "https://www.youtube-nocookie.com";
const LOAD_TIMEOUT_MS = 12_000;

export type VideoState = "unstarted" | "playing" | "paused" | "buffering" | "ended" | "cued";

export interface VideoOptions {
  videoId: string;
  /** Accessible name for the player frame. */
  title: string;
  /**
   * Shows YouTube's own controls, for a teacher finding a place in a video.
   * Activities leave them off and drive the player themselves.
   */
  controls?: boolean;
  onState?: (state: VideoState) => void;
  /** The browser refused to start playback without a tap on the video itself. */
  onBlocked?: () => void;
  /** The video would not load or refused to embed. `code` is YouTube's, if any. */
  onError?: (code: number | undefined) => void;
}

export interface Video extends SoundSource {
  /** Starts playing from `seconds`. Must be called from a tap or click. */
  playFrom(seconds: number): void;
  state(): VideoState;
  /** 0 to 100. Ignored on iPhones, where only the hardware buttons set volume. */
  setVolume(percent: number): void;
  destroy(): void;
}

export function watchUrl(videoId: string): string {
  return `https://www.youtube.com/watch?v=${videoId}`;
}

// The small part of YouTube's interface this app uses.
interface YTPlayer {
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  playVideo(): void;
  pauseVideo(): void;
  getCurrentTime(): number;
  getDuration(): number;
  getPlayerState(): number;
  setVolume(volume: number): void;
  getIframe(): HTMLIFrameElement;
  destroy(): void;
}
interface YTNamespace {
  Player: new (element: HTMLElement, options: Record<string, unknown>) => YTPlayer;
}
declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

const STATES: Record<number, VideoState> = {
  [-1]: "unstarted",
  0: "ended",
  1: "playing",
  2: "paused",
  3: "buffering",
  5: "cued",
};

let apiLoading: Promise<YTNamespace> | undefined;

function loadApi(): Promise<YTNamespace> {
  apiLoading ??= new Promise<YTNamespace>((resolve, reject) => {
    if (window.YT?.Player) {
      resolve(window.YT);
      return;
    }
    const timer = setTimeout(() => reject(new Error("The video player took too long to load")), LOAD_TIMEOUT_MS);
    window.onYouTubeIframeAPIReady = () => {
      clearTimeout(timer);
      resolve(window.YT!);
    };
    const script = document.createElement("script");
    script.src = API_SRC;
    script.async = true;
    script.onerror = () => {
      clearTimeout(timer);
      reject(new Error("The video player could not be loaded"));
    };
    document.head.append(script);
  });
  // A failed load may be retried by a later call.
  apiLoading.catch(() => {
    apiLoading = undefined;
  });
  return apiLoading;
}

/**
 * Creates a player inside `mount`. Resolves when the player is ready to be
 * told to play; rejects if it cannot be loaded at all.
 */
export async function createVideo(mount: HTMLElement, options: VideoOptions): Promise<Video> {
  const YT = await loadApi();
  const target = document.createElement("div");
  mount.replaceChildren(target);

  return new Promise<Video>((resolve, reject) => {
    let ready = false;
    const timer = setTimeout(() => {
      if (!ready) reject(new Error("The video took too long to load"));
    }, LOAD_TIMEOUT_MS);

    const player = new YT.Player(target, {
      videoId: options.videoId,
      host: PRIVACY_HOST,
      width: "100%",
      height: "100%",
      playerVars: {
        playsinline: 1,
        controls: options.controls ? 1 : 0,
        disablekb: options.controls ? 0 : 1,
        fs: 0,
        rel: 0,
        origin: window.location.origin,
      },
      events: {
        onReady: () => {
          ready = true;
          clearTimeout(timer);
          player.getIframe().title = options.title;
          resolve(video);
        },
        onStateChange: (event: { data: number }) => {
          options.onState?.(STATES[event.data] ?? "unstarted");
        },
        onAutoplayBlocked: () => options.onBlocked?.(),
        onError: (event: { data: number }) => {
          clearTimeout(timer);
          if (ready) options.onError?.(event.data);
          else reject(new Error(`The video could not be played (YouTube error ${event.data})`));
        },
      },
    });

    const video: Video = {
      playFrom(seconds) {
        player.seekTo(seconds, true);
        player.playVideo();
      },
      play: () => player.playVideo(),
      pause: () => player.pauseVideo(),
      seek: (seconds) => player.seekTo(seconds, true),
      time: () => player.getCurrentTime() ?? 0,
      duration: () => player.getDuration() ?? 0,
      state: () => STATES[player.getPlayerState()] ?? "unstarted",
      setVolume: (percent) => player.setVolume(Math.max(0, Math.min(100, percent))),
      destroy: () => player.destroy(),
    };
  });
}
