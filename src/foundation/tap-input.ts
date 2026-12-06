/**
 * Tap input shared by every tapping activity: the space bar or any letter
 * key, and a pointer press (mouse or touch) on the tap pad.
 */

export interface TapInputOptions {
  pad: HTMLElement;
  /** A second tap sooner than this after the last one is ignored. */
  debounceMs: number;
  /** Taps are ignored while this returns false. */
  enabled: () => boolean;
  /** `timeMs` is the event's own time stamp, on the performance.now() clock. */
  onTap: (timeMs: number) => void;
}

const TAP_KEY = /^[a-z ]$/i;
const TYPING_TARGETS = "input, textarea, select, [contenteditable]";
const OTHER_CONTROLS = "button, a[href]";

/** Starts listening. Returns a function that stops. */
export function listenForTaps(options: TapInputOptions): () => void {
  const { pad, debounceMs, enabled, onTap } = options;
  let lastTap = -Infinity;

  const tap = (timeMs: number) => {
    if (timeMs - lastTap < debounceMs) return;
    lastTap = timeMs;
    onTap(timeMs);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (!enabled() || !TAP_KEY.test(event.key)) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest(TYPING_TARGETS)) return;
    // Space on another button or link must still work that control.
    if (target && target !== pad && target.closest(OTHER_CONTROLS)) return;
    // Stops the page scrolling on space, and the pad "clicking" a second time.
    event.preventDefault();
    // A held key repeats; only the first press is a tap.
    if (event.repeat) return;
    tap(event.timeStamp);
  };

  const onPointerDown = (event: PointerEvent) => {
    if (!enabled()) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    event.preventDefault();
    pad.focus({ preventScroll: true });
    tap(event.timeStamp);
  };

  window.addEventListener("keydown", onKeyDown);
  pad.addEventListener("pointerdown", onPointerDown);
  return () => {
    window.removeEventListener("keydown", onKeyDown);
    pad.removeEventListener("pointerdown", onPointerDown);
  };
}
