import { isWater, restOf, WATER } from '../world/blocks.ts'
import type { World } from '../world/store.ts'
import type { Cell } from './history.ts'
/** Removed blocks next to water fill with water. Water comes from the side or from above, never from below. */
export function emptied(w: World, cells: readonly (readonly [number, number, number])[]): Cell[] {
  const wetBlock = (b: number) => isWater(b) || restOf(b) === WATER, key = (x: number, y: number, z: number) => `${x},${y},${z}`, open = new Map(cells.map(c => [key(...c), c])), wet = new Set<string>(), next: (readonly [number, number, number])[] = []
  const add = (x: number, y: number, z: number) => { const k = key(x, y, z), c = open.get(k); if (c && !wet.has(k)) { wet.add(k); next.push(c) } }
  for (const [x, y, z] of cells) if ([[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0]].some(([a, b, c]) => !open.has(key(x + a!, y + b!, z + c!)) && wetBlock(w.get(x + a!, y + b!, z + c!)))) add(x, y, z)
  while (next.length) { const [x, y, z] = next.pop()!; add(x + 1, y, z); add(x - 1, y, z); add(x, y, z + 1); add(x, y, z - 1); add(x, y - 1, z) }
  return cells.map(([x, y, z]) => [x, y, z, wet.has(key(x, y, z)) ? WATER : 0] as const)
}
