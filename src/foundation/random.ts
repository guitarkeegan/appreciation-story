/** Chance that can be repeated: the same seed always gives the same numbers. */

export type Random = () => number;

/** A small repeatable generator of numbers from 0 up to 1 (the public-domain "mulberry32"). */
export function randomFrom(seed: number): Random {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
