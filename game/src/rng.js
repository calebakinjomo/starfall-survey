// Seeded randomness for Starfall Survey.
//
// One tiny generator (mulberry32) drives the whole star system, so a given
// seed always builds the same planets, fields and starfield. The game takes
// its seed from the URL (?seed=) for screenshots and replays, and falls back
// to a fresh random seed for ordinary play.

/** A mulberry32 step function bound to one seed. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * A small random toolkit over one seeded stream.
 * next()      a float in [0, 1)
 * range(a,b)  a float in [a, b)
 * int(a,b)    a whole number in [a, b]
 * pick(list)  one element of list
 * chance(p)   true with probability p
 */
export function makeRng(seed) {
  const next = mulberry32(seed);
  return {
    next,
    range(a, b) {
      return a + (b - a) * next();
    },
    int(a, b) {
      return a + Math.floor(next() * (b - a + 1));
    },
    pick(list) {
      return list[Math.floor(next() * list.length)];
    },
    chance(p) {
      return next() < p;
    },
  };
}

/** Turn a short string into a numeric seed (for named seeds). */
export function seedFromString(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
