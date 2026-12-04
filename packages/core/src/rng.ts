/**
 * Small deterministic PRNG (mulberry32). The state is a single 32-bit integer
 * kept inside the game state, so a save replays identically.
 */
export function nextRandom(state: number): { value: number; state: number } {
  let t = (state + 0x6d2b79f5) | 0;
  let r = Math.imul(t ^ (t >>> 15), 1 | t);
  r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
  const value = ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  return { value, state: t };
}

/** Rolls an integer in 1..sides. */
export function rollDie(state: number, sides: number): { value: number; state: number } {
  const r = nextRandom(state);
  return { value: 1 + Math.floor(r.value * sides), state: r.state };
}

/** Turns any string seed into a 32-bit state (FNV-1a). */
export function seedFromString(seed: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}
