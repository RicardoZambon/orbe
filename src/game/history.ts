import type { World } from '../world/store.ts'
import { isPlant, restOf } from '../world/blocks.ts'
import { TOP } from '../world/geo.ts'
export type Cell = readonly [x: number, y: number, z: number, b: number]
type Change = [x: number, y: number, z: number, was: number, now: number]
/** All changes go through here. One call is one step for undo. */
export class History {
  private past: Change[][] = []; private future: Change[][] = []; private size = 0
  constructor(readonly world: World, readonly limit = 400000) {}
  get canUndo() { return this.past.length > 0 }
  get canRedo() { return this.future.length > 0 }
  /** Writes blocks. Returns how many changed. With `join` the change belongs to the last step. */
  apply(cells: Iterable<Cell>, join = false): number {
    const done: Change[] = []
    const one = (x: number, y: number, z: number, b: number) => { const was = this.world.set(x, y, z, b); if (was >= 0) done.push([x, y, z, was, b]) }
    for (const [x, y, z, b] of cells) { one(x, y, z, b); const up = y + 1 < TOP ? this.world.get(x, y + 1, z) : 0; if (isPlant(up)) one(x, y + 1, z, restOf(up)) }
    if (!done.length) return 0
    for (const g of this.future) this.size -= g.length; this.future = []
    if (join && this.past.length) this.past[this.past.length - 1]!.push(...done); else this.past.push(done)
    this.size += done.length; while (this.size > this.limit && this.past.length > 1) this.size -= this.past.shift()!.length
    return done.length
  }
  undo(): Change[] | null { const g = this.past.pop(); if (!g) return null; for (let i = g.length - 1; i >= 0; i--) { const [x, y, z, was] = g[i]!; this.world.put(x, y, z, was) } this.future.push(g); return g }
  redo(): Change[] | null { const g = this.future.pop(); if (!g) return null; for (const [x, y, z, , now] of g) this.world.put(x, y, z, now); this.past.push(g); return g }
  clear() { this.past = []; this.future = []; this.size = 0 }
}
