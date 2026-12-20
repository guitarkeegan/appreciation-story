/**
 * The arithmetic of a tape loop: where the bars of a recording fall, and the
 * samples of a length of tape cut out and joined end to start. Pure logic.
 */

/** The bar lines of a recording: the start of every bar, then the end of the last one. */
export function barLines(barStarts: readonly number[], seconds: number): number[] {
  return [...barStarts, seconds];
}

/** The length of the bar that holds a position, or the nearest bar for a position outside them all. */
function barAround(lines: readonly number[], index: number): { from: number; length: number; bar: number } {
  const bar = Math.min(Math.max(index, 0), lines.length - 2);
  return { from: lines[bar]!, length: lines[bar + 1]! - lines[bar]!, bar };
}

/**
 * A time as a count of bars from the first bar line, with the part of a bar
 * as a fraction. Bar lines, not one tempo, so a recording made without a
 * click is measured by its own bars. Outside the bar lines, the nearest bar's
 * length carries on.
 */
export function barAt(lines: readonly number[], seconds: number): number {
  if (lines.length < 2) return 0;
  let index = lines.findIndex((line) => line > seconds) - 1;
  if (index === -2) index = lines.length - 2;
  const { from, length, bar } = barAround(lines, index);
  return bar + (seconds - from) / length;
}

/** The time of a count of bars: the other way round from `barAt`. */
export function timeAtBar(lines: readonly number[], bars: number): number {
  if (lines.length < 2) return 0;
  const { from, length, bar } = barAround(lines, Math.floor(bars));
  return from + (bars - bar) * length;
}

/**
 * The tape between two times, as samples that repeat without a click. Over
 * the last `fadeSec` the tape fades into what came just before the start, so
 * the end of the loop runs straight into its beginning.
 */
export function cutLoop(
  tape: Float32Array,
  sampleRate: number,
  startSec: number,
  endSec: number,
  fadeSec: number,
): Float32Array {
  const start = Math.max(0, Math.min(tape.length - 1, Math.round(startSec * sampleRate)));
  const end = Math.max(start + 1, Math.min(tape.length, Math.round(endSec * sampleRate)));
  const loop = tape.slice(start, end);
  const fade = Math.min(Math.round(fadeSec * sampleRate), Math.floor(loop.length / 2));
  for (let back = 1; back <= fade; back++) {
    // `back` samples before the join. What came before the start of the tape is silence.
    const before = start - back >= 0 ? tape[start - back]! : 0;
    const weight = 1 - (back - 0.5) / fade;
    const at = loop.length - back;
    loop[at] = loop[at]! * (1 - weight) + before * weight;
  }
  return loop;
}

/** The same samples, last first: tape played backwards. */
export function reversed(samples: Float32Array): Float32Array {
  return samples.slice().reverse();
}

/** Several tracks as one, each at its own gain. As long as the shortest. */
export function mixDown(tracks: readonly Float32Array[], gains: readonly number[]): Float32Array {
  const length = tracks.length > 0 ? Math.min(...tracks.map((track) => track.length)) : 0;
  const mix = new Float32Array(length);
  tracks.forEach((track, index) => {
    const gain = gains[index] ?? 1;
    for (let at = 0; at < length; at++) mix[at] = mix[at]! + track[at]! * gain;
  });
  return mix;
}

/** How loud samples are on average, as a share of full scale. `every` reads one sample in that many. */
export function rmsOf(samples: Float32Array, every = 4): number {
  let sum = 0;
  let count = 0;
  for (let at = 0; at < samples.length; at += every) {
    sum += samples[at]! * samples[at]!;
    count++;
  }
  return count > 0 ? Math.sqrt(sum / count) : 0;
}
