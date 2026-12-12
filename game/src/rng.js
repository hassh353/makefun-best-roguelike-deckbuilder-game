// rng.js — deterministic seeded randomness for Emberfall runs.
// Every run is driven by one seed so a climb can be replayed or shared:
// the same seed always builds the same tower, shuffles the same decks,
// and rolls the same rewards.

/** Hash any seed text/number into a 32-bit unsigned integer. */
export function hashSeed(seed) {
  const text = String(seed ?? 'emberfall');
  let h = 2166136261 >>> 0;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Create a mulberry32 generator: tiny, fast, and good enough for shuffling
 * decks and picking rooms. Returns an object of friendly helpers.
 */
export function makeRng(seed) {
  let state = hashSeed(seed) || 0x9e3779b9;
  function nextFloat() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return {
    float: nextFloat,
    /** Integer in [min, max], both ends included. */
    int(min, max) {
      return min + Math.floor(nextFloat() * (max - min + 1));
    },
    /** True with probability p (0..1). */
    chance(p) {
      return nextFloat() < p;
    },
    /** One random element of a non-empty array. */
    pick(list) {
      return list[Math.floor(nextFloat() * list.length)];
    },
    /** Weighted pick from [{item, weight}, ...]. */
    weighted(entries) {
      const total = entries.reduce((sum, e) => sum + e.weight, 0);
      let roll = nextFloat() * total;
      for (const e of entries) {
        roll -= e.weight;
        if (roll <= 0) return e.item;
      }
      return entries[entries.length - 1].item;
    },
    /** In-place Fisher–Yates shuffle; returns the same array. */
    shuffle(list) {
      for (let i = list.length - 1; i > 0; i--) {
        const j = Math.floor(nextFloat() * (i + 1));
        [list[i], list[j]] = [list[j], list[i]];
      }
      return list;
    },
    /** A shuffled copy, leaving the original untouched. */
    shuffled(list) {
      return this.shuffle([...list]);
    },
  };
}

/** A fresh human-friendly seed like "ember-4821" for a brand-new run. */
export function randomSeedText() {
  const words = ['ember', 'lantern', 'cinder', 'beacon', 'ash', 'flare', 'wick', 'hearth'];
  const word = words[Math.floor(Math.random() * words.length)];
  return `${word}-${Math.floor(1000 + Math.random() * 9000)}`;
}
