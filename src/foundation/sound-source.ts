/**
 * What a mechanic that follows a timeline asks of its sound. The embedded
 * video is the first source. Music the app plays itself will be a second.
 */
export interface SoundSource {
  /** Carries on from the current position. Must be called from a tap or click. */
  play(): void;
  pause(): void;
  /** Moves to a position in seconds, without starting or stopping. */
  seek(seconds: number): void;
  /** Current position in seconds. */
  time(): number;
  /** Total length in seconds. 0 until the source knows it. */
  duration(): number;
}

/**
 * Reports a source's position at a steady interval, for drawing a playhead.
 * Kept in plain TypeScript, so the screen decides what a new position redraws.
 * Returns the function that stops it.
 */
export function watchTime(source: SoundSource, onTime: (seconds: number) => void, everyMs: number): () => void {
  let last = Number.NaN;
  const timer = setInterval(() => {
    const now = source.time();
    if (now === last) return;
    last = now;
    onTime(now);
  }, everyMs);
  return () => clearInterval(timer);
}
