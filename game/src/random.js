// Seeded random numbers for When the Mountain Calls.
// One tiny deterministic generator (mulberry32) drives the whole run: the
// same seed always builds the same nine regions, the same quest and the same
// clue, so a run can be shared and replayed by seed alone.

export function hashSeed(text) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeRng(seedText) {
  const rand = mulberry32(hashSeed(seedText));
  return {
    next: rand,
    int(min, max) {
      // inclusive on both ends
      return min + Math.floor(rand() * (max - min + 1));
    },
    pick(list) {
      return list[Math.floor(rand() * list.length)];
    },
    chance(p) {
      return rand() < p;
    },
  };
}
