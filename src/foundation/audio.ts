/**
 * The app's own sounds, made with the browser's audio system. Browsers block
 * audio until the user acts, so unlockAudio must be called from a tap or click.
 */

let context: AudioContext | undefined;

export function unlockAudio(): void {
  // On iPhones, lets the app's sounds play with the ringer switch on silent.
  // Not available in every browser, so failure is ignored.
  try {
    const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
    if (session) session.type = "playback";
  } catch {
    /* optional */
  }
  try {
    context ??= new AudioContext({ latencyHint: "interactive" });
    if (context.state !== "running") void context.resume();
  } catch {
    context = undefined;
  }
}

/** The sound system, once a tap or click has unlocked it. Nothing when the browser has none. */
export function audioContext(): AudioContext | undefined {
  return context;
}

export type ClickKind = "tap" | "beat" | "downbeat";

const CLICK: Record<ClickKind, { hz: number; gain: number }> = {
  tap: { hz: 1900, gain: 0.12 },
  beat: { hz: 1000, gain: 0.35 },
  downbeat: { hz: 1500, gain: 0.45 },
};

/** Plays a short click now, or after `delayMs`. Silent if audio is unavailable. */
export function playClick(kind: ClickKind, delayMs = 0): void {
  if (!context || context.state !== "running") return;
  const { hz, gain } = CLICK[kind];
  const start = context.currentTime + delayMs / 1000;
  const oscillator = context.createOscillator();
  const envelope = context.createGain();
  oscillator.type = "square";
  oscillator.frequency.value = hz;
  envelope.gain.setValueAtTime(gain, start);
  envelope.gain.exponentialRampToValueAtTime(0.0001, start + 0.04);
  oscillator.connect(envelope).connect(context.destination);
  oscillator.start(start);
  oscillator.stop(start + 0.05);
}
