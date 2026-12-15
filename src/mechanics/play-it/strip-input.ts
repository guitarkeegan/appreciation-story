/**
 * Input for the pitch strip: where the pitch is, and whether the tone
 * sounds. Plain TypeScript, outside the screen's reactive state, so drawing
 * the screen can never delay a note.
 *
 * - Touch or mouse: hold the strip to sound the tone, and drag to move the pitch.
 * - Laptop: hold the play key to sound the tone, and move the mouse or
 *   trackpad up and down while holding it. No button is pressed.
 * - Keyboard alone: the up and down arrows move the pitch, with Shift for
 *   larger steps, and the space bar starts and stops the tone.
 *
 * Movement is relative: the pitch moves by how far the finger or pointer
 * moves, wherever it started. A new hold resumes where the last one stopped.
 */
import type { PlayItLesson } from "../../foundation/lesson";

export interface StripState {
  /** From 0, the lowest note, to 1, the highest. */
  position: number;
  sounding: boolean;
}

export type StripSource = "touch" | "pointer" | "keys";

export interface StripInputOptions {
  strip: HTMLElement;
  controls: PlayItLesson["controls"];
  /** Input is ignored while this returns false. */
  enabled: () => boolean;
  /** `timeMs` is the event's own time stamp, on the performance.now() clock. */
  onChange: (state: StripState, timeMs: number) => void;
  /** Called when the student plays in a way that shows what they are playing on. */
  onSource?: (source: StripSource) => void;
}

export interface StripInput {
  state(): StripState;
  /** Puts the pitch somewhere, as at the start of a climb. */
  moveTo(position: number): void;
  /** Lets go of everything that is holding the tone on. */
  release(): void;
  /** Stops listening. */
  stop(): void;
}

/** Fields with keys of their own: text, a drop-down, radio buttons, a slider. They keep the arrows and the space bar. */
const TYPING_TARGETS = "input, textarea, select, [contenteditable]";
/** Fields where the play key types a character. Anywhere else it sounds the tone. */
const TEXT_TARGETS =
  "textarea, select, [contenteditable], input:not([type=radio]):not([type=checkbox]):not([type=range])";
const OTHER_CONTROLS = "button, a[href], summary";
/** Added to the page while the play key is held, so the pointer is hidden. See PlayIt.module.css. */
export const HOLDING_CLASS = "play-it-holding";

const clamp = (value: number) => Math.min(1, Math.max(0, value));

export function listenToStrip(options: StripInputOptions): StripInput {
  const { strip, controls, enabled, onChange, onSource } = options;
  let position = 0.5;
  /** The three ways the tone is held on. */
  let pointerHeld = false;
  /** The one finger or mouse that holds the strip. Any other is ignored, so a second touch cannot move the pitch. */
  let pointerId: number | undefined;
  let keyHeld = false;
  /** The physical key that is held, so letting go is noticed even if Shift changed what the key types. */
  let heldCode = "";
  let toggled = false;
  let lastY = 0;

  const state = (): StripState => ({ position, sounding: pointerHeld || keyHeld || toggled });
  const changed = (timeMs: number) => onChange(state(), timeMs);
  /** The pitch moves by the share of the strip's height that the finger or pointer moved. */
  const moveBy = (pixelsUp: number, timeMs: number) => {
    const span = strip.clientHeight * controls.dragSpan;
    if (span <= 0 || pixelsUp === 0) return;
    position = clamp(position + pixelsUp / span);
    changed(timeMs);
  };
  const holdKey = (held: boolean, timeMs: number) => {
    keyHeld = held;
    document.documentElement.classList.toggle(HOLDING_CLASS, held);
    changed(timeMs);
  };

  const refuse = (event: Event) => {
    if (enabled() && event.cancelable) event.preventDefault();
  };

  const onPointerDown = (event: PointerEvent) => {
    if (!enabled() || pointerHeld) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    event.preventDefault();
    pointerId = event.pointerId;
    strip.setPointerCapture(event.pointerId);
    strip.focus({ preventScroll: true });
    pointerHeld = true;
    lastY = event.clientY;
    onSource?.(event.pointerType === "touch" ? "touch" : "pointer");
    changed(event.timeStamp);
  };
  const onPointerMove = (event: PointerEvent) => {
    if (!pointerHeld || event.pointerId !== pointerId) return;
    const up = lastY - event.clientY;
    lastY = event.clientY;
    moveBy(up, event.timeStamp);
  };
  const onPointerUp = (event: PointerEvent) => {
    if (!pointerHeld || event.pointerId !== pointerId) return;
    pointerHeld = false;
    changed(event.timeStamp);
  };

  const onMouseMove = (event: MouseEvent) => {
    if (keyHeld) moveBy(-event.movementY, event.timeStamp);
  };

  const onPlayKey = (event: KeyboardEvent) => {
    event.preventDefault();
    if (event.repeat || keyHeld) return;
    heldCode = event.code;
    onSource?.("pointer");
    holdKey(true, event.timeStamp);
  };
  const onArrow = (event: KeyboardEvent, up: boolean) => {
    event.preventDefault();
    const step = event.shiftKey ? controls.largeStep : controls.smallStep;
    position = clamp(position + (up ? step : -step));
    onSource?.("keys");
    changed(event.timeStamp);
  };
  const onSpace = (event: KeyboardEvent, target: Element | null) => {
    // The space bar on another button or link must still work that control.
    if (target && target !== strip && target.closest(OTHER_CONTROLS)) return;
    event.preventDefault();
    if (event.repeat) return;
    toggled = !toggled;
    onSource?.("keys");
    changed(event.timeStamp);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (!enabled() || event.ctrlKey || event.metaKey || event.altKey) return;
    const target = event.target instanceof Element ? event.target : null;
    if (event.key === controls.playKey) {
      // In a text field the play key is a character to type.
      if (!target?.closest(TEXT_TARGETS)) onPlayKey(event);
      return;
    }
    // A text field, a drop-down, radio buttons and a slider keep the arrows and the space bar.
    if (target?.closest(TYPING_TARGETS)) return;
    if (event.key === "ArrowUp" || event.key === "ArrowDown") onArrow(event, event.key === "ArrowUp");
    else if (event.key === " ") onSpace(event, target);
  };
  const onKeyUp = (event: KeyboardEvent) => {
    if (keyHeld && (event.code === heldCode || event.key === controls.playKey)) holdKey(false, event.timeStamp);
  };

  const release = () => {
    const was = state().sounding;
    pointerHeld = false;
    toggled = false;
    keyHeld = false;
    document.documentElement.classList.remove(HOLDING_CLASS);
    if (was) changed(performance.now());
  };

  strip.addEventListener("pointerdown", onPointerDown);
  strip.addEventListener("pointermove", onPointerMove);
  strip.addEventListener("pointerup", onPointerUp);
  strip.addEventListener("pointercancel", onPointerUp);
  // On an iPhone a finger that rests on the strip is a long press, which brings up the text loupe and the
  // copy menu over the words nearby. Refusing the touch itself stops both. The pointer events still arrive.
  strip.addEventListener("touchstart", refuse, { passive: false });
  strip.addEventListener("contextmenu", refuse);
  document.addEventListener("mousemove", onMouseMove);
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  // A key let go while another window has the keyboard is never heard of.
  window.addEventListener("blur", release);

  return {
    state,
    moveTo(next) {
      position = clamp(next);
      changed(performance.now());
    },
    release,
    stop() {
      release();
      strip.removeEventListener("pointerdown", onPointerDown);
      strip.removeEventListener("pointermove", onPointerMove);
      strip.removeEventListener("pointerup", onPointerUp);
      strip.removeEventListener("pointercancel", onPointerUp);
      strip.removeEventListener("touchstart", refuse);
      strip.removeEventListener("contextmenu", refuse);
      document.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", release);
    },
  };
}
