import type { World } from './types.ts'
/** mulberry32. The state lives in the world, so a saved game goes on in the same way. */
export function rnd(w: { rng: number }): number {
  w.rng = (w.rng + 0x6d2b79f5) | 0
  let t = w.rng
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
/** Bell-shaped noise with mean 0 and deviation close to 1. */
export const noise = (w: World) => (rnd(w) + rnd(w) + rnd(w) + rnd(w) - 2) * 1.732
