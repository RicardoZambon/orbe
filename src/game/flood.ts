import { isPlant, isWater, restOf, WATER } from '../world/blocks.ts'
import type { World } from '../world/store.ts'
import type { Cell } from './history.ts'
type Place = readonly [x: number, y: number, z: number]
const key = (x: number, y: number, z: number) => `${x},${y},${z}`, SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const
/** One opening fills at most this many blocks. On open land the water only makes a puddle. */
export const BASIN = 6000, PUDDLE = 4
/** Where water goes when it gets free at these places: down first, then to the sides. It never climbs.
 *  A closed space fills up to the height of the opening. Open land gets a small puddle, not an endless sheet. */
export function flow(w: World, from: readonly Place[], open: (x: number, y: number, z: number) => boolean): Place[] {
  const seen = new Set<string>(), out: Place[] = [], free = (x: number, y: number, z: number) => y > 0 && !seen.has(key(x, y, z)) && open(x, y, z), rest = (x: number, y: number, z: number) => !open(x, y, z) || seen.has(key(x, y, z))
  // Places already known to run over. They save the same long search for every neighbour.
  const over = new Set<string>(); let work = 0
  const take = (p: Place) => { seen.add(key(...p)); out.push(p) }
  let falls: Place[] = from.filter(p => free(...p)).sort((a, b) => b[1] - a[1])
  while (falls.length && out.length < BASIN) {
    const next: Place[] = []
    for (const [x, top, z] of falls) {
      if (!free(x, top, z)) continue
      let y = top; const line: Place[] = []; while (free(x, y, z)) { line.push([x, y, z]); y-- } y++; const landed = isWater(w.get(x, y - 1, z)) && !seen.has(key(x, y - 1, z))
      for (const p of line) take(p); if (landed && line.length > 1) continue
      // Fill level by level from the floor, as long as the water stays inside walls.
      for (let level = y; level <= top; level++) {
        const flat: Place[] = [], mark = new Set<string>([key(x, level, z)]), queue: [number, number, number][] = [[x, z, 0]]; let leaks = over.has(key(x, level, z)) || work > 40000
        for (let i = 0; i < queue.length && !leaks; i++) { const [a, b, d] = queue[i]!; for (const [p, q] of SIDES) { const X = a + p, Z = b + q, k = key(X, level, Z); if (mark.has(k) || !free(X, level, Z)) continue; mark.add(k); if (!rest(X, level - 1, Z) || over.has(k) || ++work > 40000 || queue.length + out.length > BASIN) { leaks = true; break } flat.push([X, level, Z]); queue.push([X, Z, d + 1]) } }
        if (!leaks) { flat.forEach(take); continue }
        for (const k of mark) over.add(k)
        // It runs over: a puddle around the fall, and it drops where the land is lower.
        const near: [number, number, number][] = [[x, z, 0]], done = new Set<string>([key(x, level, z)])
        for (let i = 0; i < near.length; i++) { const [a, b, d] = near[i]!; if (d >= PUDDLE) continue; for (const [p, q] of SIDES) { const X = a + p, Z = b + q, k = key(X, level, Z); if (done.has(k) || !free(X, level, Z)) continue; done.add(k); if (rest(X, level - 1, Z)) { take([X, level, Z]); near.push([X, Z, d + 1]) } else next.push([X, level, Z]) } }
        break
      }
    }
    falls = next.sort((a, b) => b[1] - a[1])
  }
  return out
}
/** Removed blocks next to water fill with water, and the water runs on into the space behind them. It comes from the side or from above, never from below. */
export function emptied(w: World, cells: readonly Place[]): Cell[] {
  const gone = new Map(cells.map(c => [key(...c), c])), wet = (x: number, y: number, z: number) => { const b = w.get(x, y, z); return isWater(b) || restOf(b) === WATER }
  const open = (x: number, y: number, z: number) => { if (!w.loaded(x, z)) return false; if (gone.has(key(x, y, z))) return !isWater(w.get(x, y, z)); const b = w.get(x, y, z); return b === 0 || (isPlant(b) && restOf(b) !== WATER) }
  const from = cells.filter(([x, y, z]) => !wet(x, y, z) && [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0]].some(([a, b, c]) => !gone.has(key(x + a!, y + b!, z + c!)) && wet(x + a!, y + b!, z + c!)))
  const water = flow(w, from, open), full = new Set(water.map(p => key(...p)))
  return [...cells.map(([x, y, z]) => [x, y, z, full.has(key(x, y, z)) || restOf(w.get(x, y, z)) === WATER ? WATER : 0] as const), ...water.filter(p => !gone.has(key(...p))).map(([x, y, z]) => [x, y, z, WATER] as const)]
}
/** A bucket of water at one place. */
export const poured = (w: World, x: number, y: number, z: number): Cell[] => flow(w, [[x, y, z]], (a, b, c) => { if (!w.loaded(a, c)) return false; const v = w.get(a, b, c); return v === 0 || (isPlant(v) && restOf(v) !== WATER) }).map(([a, b, c]) => [a, b, c, WATER] as const)
