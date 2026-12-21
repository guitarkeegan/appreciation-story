/**
 * The arithmetic of a mix: fader levels in decibels, and how loud a set of
 * tracks is once each has its level. Pure logic.
 */

/** A level in decibels as the number a track's samples are multiplied by. */
export function dbToGain(db: number): number {
  return 10 ** (db / 20);
}

export function gainToDb(gain: number): number {
  return 20 * Math.log10(gain);
}

/**
 * How the tracks of a recording add up: entry [i][j] is the average of track
 * i's samples times track j's. With it, the loudness of any mix of the tracks
 * is found from the fader levels alone, without mixing the sound again.
 *
 * `every` reads one sample in that many, which is plenty for an average.
 */
export function overlapOf(tracks: readonly Float32Array[], every = 4): number[][] {
  const length = Math.min(...tracks.map((track) => track.length));
  const count = Math.max(1, Math.ceil(length / every));
  return tracks
    .map((a, i) =>
      tracks.map((b, j) => {
        // The table is the same both ways, so the lower half is filled in below.
        if (j < i) return 0;
        let sum = 0;
        for (let at = 0; at < length; at += every) sum += a[at]! * b[at]!;
        return sum / count;
      }),
    )
    .map((row, i, table) => row.map((value, j) => (j < i ? table[j]![i]! : value)));
}

/** The average power of the tracks mixed at these gains. */
export function mixPower(gains: readonly number[], overlap: readonly (readonly number[])[]): number {
  let power = 0;
  for (let i = 0; i < gains.length; i++) {
    for (let j = 0; j < gains.length; j++) power += gains[i]! * gains[j]! * (overlap[i]?.[j] ?? 0);
  }
  return Math.max(0, power);
}

/**
 * The gain that brings a mix to a set loudness, so two mixes of the same
 * tracks can be compared by their balance and not by their volume. A silent
 * mix is left as it is.
 */
export function evenGain(gains: readonly number[], overlap: readonly (readonly number[])[], rms: number): number {
  const power = mixPower(gains, overlap);
  return power > 0 ? rms / Math.sqrt(power) : 1;
}
