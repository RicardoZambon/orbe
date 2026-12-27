import { MATERIALS } from './blocks.ts'
import { CS } from './gen.ts'
import { H, W, latOf } from './geo.ts'
/** The seasons change only the colours. The blocks, and with them every save, stay the same.
 *  One pixel for each chunk: snow in winter, colour of the leaves, dry season, and the half of the Earth. */
export const MW = W / CS, MH = H / CS
/** How much of the year has snow, from the climate class: 0 never, 1 most of the year. */
export function snowOf(cls: number, lat: number): number {
  const a = Math.abs(lat); if (cls >= 30) return 1; if (cls === 29) return a > 50 ? 0.9 : 0.35
  if (cls >= 17) return [0.5, 0.68, 0.86, 1][(cls - 17) % 4]!
  if (cls === 16 || cls === 13) return 0.45; if (cls === 15 || cls === 12) return a > 46 ? 0.3 : a > 38 ? 0.16 : 0
  if (cls === 14 || cls === 11) return a > 34 ? 0.2 : 0; if (cls === 5 || cls === 7) return a > 44 ? 0.55 : a > 36 ? 0.35 : 0; return 0
}
/** Do the leaves change in autumn? */
export const leafOf = (cls: number, lat: number) => { const a = Math.abs(lat); return cls >= 17 && cls <= 28 ? 1 : cls >= 11 && cls <= 16 ? Math.max(0, Math.min(1, (a - 27) / 9)) : cls === 7 ? 0.7 : cls >= 8 && cls <= 10 ? 0.4 : 0 }
/** Dry part of the year: below 0 the winter is dry, above 0 the summer. */
export const dryOf = (cls: number) => cls === 3 ? -1 : cls === 6 ? -0.8 : cls >= 11 && cls <= 13 ? -0.7 : cls === 2 ? -0.25 : cls === 8 ? 0.9 : cls === 9 ? 0.65 : cls === 10 ? 0.4 : (cls >= 17 && cls <= 20) ? 0.4 : cls === 7 ? 0.4 : 0
export const halfOf = (lat: number) => Math.max(0, Math.min(1, 0.5 + lat / 24))
/** Strength of the winter (1 the coldest day, -1 the hottest) and of the autumn (1 in the middle of autumn, -1 in spring). */
export const yearAt = (day: number, lat: number) => { const a = (day - 15) / 365 * 2 * Math.PI, h = halfOf(lat) * 2 - 1; return { winter: Math.cos(a) * h, autumn: -Math.sin(a) * h } }
export type SeasonName = 'spring' | 'summer' | 'autumn' | 'winter'
/** Middle of each season in this half of the Earth. */
export const dayOf = (s: SeasonName, lat: number) => ({ winter: 15, spring: 105, summer: 197, autumn: 293 }[s] + (lat < 0 ? 182 : 0) - 1) % 365 + 1
export const seasonAt = (day: number, lat: number): SeasonName => { const d = (day + (lat < 0 ? 183 : 0)) % 365; return d < 79 || d >= 355 ? 'winter' : d < 172 ? 'spring' : d < 265 ? 'summer' : 'autumn' }
export function seasonMap(climate: (x: number, z: number) => number): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(MW * MH * 4), cls = new Uint8Array(MW * MH)
  for (let j = 0; j < MH; j++) for (let i = 0; i < MW; i++) cls[i + j * MW] = climate(i * CS + 16, j * CS + 16)
  // The sea has no class. Coasts and islands take the one of the nearest land.
  for (let n = 0; n < 6; n++) { const was = cls.slice(); for (let j = 0; j < MH; j++) for (let i = 0; i < MW; i++) if (!was[i + j * MW]) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const v = was[(i + a! + MW) % MW + Math.max(0, Math.min(MH - 1, j + b!)) * MW]!; if (v) { cls[i + j * MW] = v; break } } }
  for (let j = 0; j < MH; j++) { const lat = latOf(j * CS + 16); for (let i = 0; i < MW; i++) { const c = cls[i + j * MW]!, o = (i + j * MW) * 4; out[o] = snowOf(c, lat) * 255; out[o + 1] = leafOf(c, lat) * 255; out[o + 2] = 127.5 + dryOf(c) * 127.5; out[o + 3] = halfOf(lat) * 255 } }
  return out
}
const LEAVES = ['leaves', 'hedge'], GRASS = ['meadow', 'savanna', 'steppe', 'moss', 'needles', 'jungle'], TUFT = ['tuft', 'drytuft', 'fern', 'reeds'], BARE = ['glass', 'glassamber', 'glassblue', 'lamp', 'paper', 'water', 'coral', 'coral2', 'kelp']
/** What the season does with each material, in the order of the pictures: 1 only snow, 2 leaves, 3 grass, 4 small grass, 5 flowers, 6 blossom, 7 autumn leaves, 8 what people build with, 0 nothing. */
export const REACT = MATERIALS.map(m => BARE.includes(m.key) ? 0 : LEAVES.includes(m.key) ? 2 : GRASS.includes(m.key) ? 3 : TUFT.includes(m.key) ? 4 : m.key === 'blossom' ? 6 : m.key === 'autumn' ? 7 : m.group === 'plant' ? 5 : ['wood', 'wall', 'roof'].includes(m.group) ? 8 : 1)
