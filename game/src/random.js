// A small seeded random number generator, so one seed always builds the same system.
// Mulberry32: fast, deterministic, and good enough for starfields and asteroid belts.

/** Make a generator from any 32-bit seed. */
export function createRandom(seed) {
  let state = seed >>> 0;
  return function random() {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A number in [min, max). */
export function range(random, min, max) {
  return min + random() * (max - min);
}

/** One of the items, picked by the generator. */
export function pick(random, items) {
  return items[Math.floor(random() * items.length)];
}

/** An angle in radians, uniform over the full circle. */
export function angle(random) {
  return random() * Math.PI * 2;
}
