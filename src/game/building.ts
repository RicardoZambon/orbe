import { isGreen, isPlant, isWater, restOf } from '../world/blocks.ts'
import type { World } from '../world/store.ts'
import type { Cell } from './history.ts'
import { mirrorModel, turnModel, type Kit } from './model.ts'
/** A kit that stands in the world as see-through blocks until the player has placed them all. */
export type Site = { kit: string; x: number; y: number; z: number; turns: number; mirror: boolean }
export class Building {
  readonly steps: { name: Kit['name']; cells: Cell[] }[]; private readonly size: Kit['size']; step = 0; left: Cell[] = []
  constructor(readonly kit: Kit, readonly site: Site) { let m: Kit = kit; if (site.mirror) m = { ...kit, ...mirrorModel(m) }; for (let i = 0; i < (site.turns & 3); i++) m = { ...kit, ...turnModel(m) }; this.size = m.size; this.steps = m.steps.map(s => ({ name: s.name, cells: s.cells.map(([x, y, z, b]) => [x + site.x, y + site.y, z + site.z, b] as const) })) }
  get done() { return this.step >= this.steps.length }
  get total() { return this.steps.reduce((n, s) => n + s.cells.length, 0) }
  /** Looks at the world. Goes on to the next step when all blocks of this one are there. */
  check(w: World): boolean { const was = this.step, n = this.left.length; for (this.step = 0; this.step < this.steps.length; this.step++) { this.left = this.steps[this.step]!.cells.filter(([x, y, z, b]) => w.get(x, y, z) !== b); if (this.left.length) break } if (this.done) this.left = []; return was !== this.step || n !== this.left.length }
  *columns(): Iterable<[number, number]> { for (let z = 0; z < this.size[2]; z++) for (let x = 0; x < this.size[0]; x++) yield [this.site.x + x, this.site.z + z] }
  /** What must go away before building: ground and plants inside the space of the kit. Water stays. */
  clearing(w: World): Cell[] {
    const out: Cell[] = [], keep = new Set(this.steps.flatMap(s => s.cells.map(c => `${c[0]},${c[1]},${c[2]}`))), { x: X, y: Y, z: Z } = this.site
    for (let y = 0; y < this.size[1] + 8; y++) for (let z = 0; z < this.size[2]; z++) for (let x = 0; x < this.size[0]; x++) { const b = w.get(X + x, Y + y, Z + z); if (!b || isWater(b)) continue; if (y >= this.size[1] ? isGreen(b) || isPlant(b) : !keep.has(`${X + x},${Y + y},${Z + z}`) || !isGreen(b)) out.push([X + x, Y + y, Z + z, restOf(b)]) }
    return out
  }
}
