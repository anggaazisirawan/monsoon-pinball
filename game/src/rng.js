// A tiny seeded random generator (mulberry32), so a screenshot pose with a
// fixed seed always plays out the same way, while a real game seeds from the
// clock. Every random choice in the game goes through one of these, never
// Math.random, so ?shot= poses are reproducible.
export function createRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** An integer in [0, n) from a seeded generator. */
export function randomInt(rng, n) {
  return Math.floor(rng() * n);
}

/** One element of `items`, picked by a seeded generator. */
export function pick(rng, items) {
  return items[randomInt(rng, items.length)];
}
