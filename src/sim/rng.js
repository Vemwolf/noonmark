/**
 * Deterministic mulberry32 PRNG storing state directly on the simulation state
 * object (`state.rngState`). Never uses Math.random().
 */

export function mulberry32Next(rngHolder) {
  let t = (rngHolder.rngState + 0x6d2b79f5) | 0;
  rngHolder.rngState = t;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function seededRange(rngHolder, min, max) {
  return min + (max - min) * mulberry32Next(rngHolder);
}
