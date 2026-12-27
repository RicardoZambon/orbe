import type { Column } from '../world/earth.ts'
import { hash } from '../world/noise.ts'
import { wrapX } from '../world/geo.ts'
import { snowOf, yearAt } from '../world/season.ts'
export type Sky = { cover: number; rain: number; snow: number; dust: number }
/** Share of time with rain or snow for each climate group. Simple, but it follows the climate class of the place. */
const chance = (k: number) => k <= 2 ? 0.42 : k === 3 ? 0.24 : k === 4 ? 0.015 : k <= 7 ? 0.08 : k <= 10 ? 0.14 : k <= 16 ? 0.3 : k <= 28 ? 0.28 : 0.3
/** Weather of a place at an hour. `day` is the day of the year. It is the same for everybody at the same time. */
export function weatherAt(c: Column, x: number, z: number, hours: number, day: number): Sky {
  const cx = Math.floor(wrapX(x) / 1024), cz = Math.floor(z / 1024), slot = Math.floor(hours / 3), t = hours / 3 - slot, p = chance(c.cls)
  const at = (s: number) => { const r = hash(cx + s * 31, cz, 700); return r < p ? 1 : r < p * 2 + 0.12 ? 0.6 : 0.12 + r * 0.25 }, u = Math.max(0, Math.min(1, (t - 0.7) / 0.3)), cover = at(slot) * (1 - u) + at(slot + 1) * u, fall = Math.max(0, (cover - 0.72) / 0.28)
  // It snows when snow lies on the ground, by the same rule as the colours of the season.
  const s = snowOf(c.cls, c.lat), cold = c.snow || c.cls >= 29 || (s > 0 && yearAt(day, c.lat).winter > 1 - s * 1.25)
  return { cover, rain: cold ? 0 : fall, snow: cold ? fall : 0, dust: c.cls === 4 && hash(cx + slot * 17, cz, 701) < 0.16 ? 0.8 * Math.min(1, Math.min(t, 1 - t) * 6) : c.cls === 4 ? 0.12 : 0 }
}
