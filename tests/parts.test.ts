import { describe, expect, it } from 'vitest'
import { emptied, poured } from '../src/game/flood.ts'
import { History, type Cell } from '../src/game/history.ts'
import { twin } from '../src/game/model.ts'
import { flips, partCells, partOf, PARTS, roomAt } from '../src/game/parts.ts'
import { block, boxesOf, isWater, M, Shape, WATER } from '../src/world/blocks.ts'
import { SV } from '../src/world/gen.ts'
import { World } from '../src/world/store.ts'
const flat = () => { const w = new World(); for (let z = 0; z < 3; z++) for (let x = 0; x < 3; x++) w.add({ cx: x, cz: 10 + z, low: 0, sections: [1, 1, 0, 0, 0, 0, 0, 0].map(v => v ? new Uint16Array(SV).fill(v) : 0) }); return w }
const cubes = (c: Cell[]) => new Set(c.filter(v => v[3]).map(v => `${v[0]},${v[1]},${v[2]}`))
describe('large pieces', () => {
  it('have valid blocks and turn back to themselves', () => { for (const p of PARTS) { const c = partCells(p, M[p.like]!, 0), sort = (v: Cell[]) => v.map(String).sort(); expect(c.length).toBeGreaterThan(4); for (const [x, y, z, b] of c) { expect(x).toBeGreaterThanOrEqual(-1); expect(x).toBeLessThanOrEqual(5); expect(z).toBeGreaterThanOrEqual(-1); expect(z).toBeLessThanOrEqual(5); expect(y).toBeGreaterThanOrEqual(-2); if (b) expect(boxesOf(b).length).toBeGreaterThan(0) } expect(sort([0, 1, 2, 3].reduce(v => v.map(([x, y, z, b]) => [4 - z, y, x, b] as const), c.map(q => [q[0], q[1], q[2], 0] as const)))).toEqual(sort(c.map(q => [q[0], q[1], q[2], 0] as const))) } })
  it('four walls close a room and share their corners', () => { const all = [0, 1, 2, 3].flatMap(t => partCells(partOf('wall')!, M.brick!, t)); expect(cubes(all).size).toBe(16 * 3) })
  it('the wall of one room is also the wall of the next room', () => {
    const grid: [number, number, number] = [20, 64, 330], look = (x: number, y: number, z: number, n: [number, number, number], dir: [number, number, number]) => roomAt({ x, y, z, b: 1, t: 10, nx: n[0], ny: n[1], nz: n[2], fy: 0.5 }, dir, [x + 0.5 + n[0] * 0.5 - dir[0] * 10, y + 0.5 + n[1] * 0.5 - dir[1] * 10, z + 0.5 + n[2] * 0.5 - dir[2] * 10], grid)
    // The north wall of the first room, seen from inside and from outside.
    expect(look(22, 66, 330, [0, 0, 1], [0, 0, -1])).toMatchObject({ at: [20, 64, 330], side: 0 }); expect(look(22, 66, 330, [0, 0, -1], [0, 0, 1])).toMatchObject({ at: [20, 64, 326], side: 2 })
    // The top of a wall starts the next floor. The ground beside the floor belongs to the same height.
    expect(look(22, 67, 330, [0, 1, 0], [0, -1, 0]).at[1]).toBe(68); expect(look(26, 63, 332, [0, 1, 0], [0, -1, 0])).toMatchObject({ at: [24, 64, 330] }); expect(look(26, 62, 332, [0, 1, 0], [0, -1, 0]).at[1]).toBe(64)
  })
  it('puts the end wall on the near end of the roof', () => { const g = partOf('gable')!, end = (t: number, f: boolean) => { const c = partCells(g, M.claytile!, t, f).filter(v => (v[3] & 127) === M.plaster); return [Math.min(...c.map(v => v[0])), Math.max(...c.map(v => v[0]))] }; expect(end(0, flips(g, 0.2, false))).toEqual([0, 0]); expect(end(0, flips(g, 0.8, false))).toEqual([4, 4]); expect(end(2, flips(g, 0.2, false))).toEqual([4, 4]); expect(flips(partOf('wall')!, 0.9, false)).toBe(false) })
  it('two half roofs meet in the middle of a house of two rooms', () => { const a = partCells(partOf('slope')!, M.claytile!, 0), b = partCells(partOf('slope')!, M.claytile!, 2).map(([x, y, z, v]) => [x, y, z + 4, v] as const), ridge = (c: readonly Cell[]) => c.filter(v => v[1] === 4).map(v => v[2]); expect(new Set(ridge(a))).toEqual(new Set([4])); expect(new Set(ridge(b))).toEqual(new Set([4])) })
})
describe('symmetric building', () => {
  it('turns slopes to the other side', () => {
    const s = block(M.brick!, Shape.slope, 1), n = block(M.brick!, Shape.slope, 0)
    expect(twin([[3, 5, 7, s]], { axis: 'x', at: 20 })).toEqual([[17, 5, 7, block(M.brick!, Shape.slope, 3)], [3, 5, 7, s]]); expect(twin([[3, 5, 7, n]], { axis: 'z', at: 20 })).toEqual([[3, 5, 13, block(M.brick!, Shape.slope, 2)], [3, 5, 7, n]]); expect(twin([[10, 5, 7, s]], { axis: 'x', at: 20 }).length).toBe(1)
  })
})
describe('running water', () => {
  const pit = (w: World, x0: number, x1: number, y: number, z0: number, z1: number) => { for (let k = y; k < 64; k++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) w.set(x, k, z, 0) }
  it('fills a dry canal when the last block goes, and undo empties it', () => {
    const w = flat(), h = new History(w); w.set(10, 63, 330, WATER); pit(w, 12, 40, 63, 330, 330); h.apply(emptied(w, [[11, 63, 330]])); for (let x = 11; x <= 40; x++) expect(isWater(w.get(x, 63, 330))).toBe(true); h.undo(); expect(w.get(25, 63, 330)).toBe(0); expect(w.get(11, 63, 330)).toBe(1)
  })
  it('fills a basin to the top and no higher', () => { const w = flat(); pit(w, 20, 24, 60, 330, 334); const c = poured(w, 22, 63, 332); expect(c.length).toBe(100); expect(Math.max(...c.map(v => v[1]))).toBe(63) })
  it('makes only a puddle on open land', () => { const w = flat(), c = poured(w, 40, 64, 350); expect(c.length).toBeGreaterThan(8); expect(c.length).toBeLessThan(60); expect(new Set(c.map(v => v[1]))).toEqual(new Set([64])) })
  it('falls from a height and never climbs', () => { const w = flat(), c = poured(w, 40, 80, 350); expect(c.filter(v => v[1] > 64).length).toBe(16); expect(Math.max(...c.map(v => v[1]))).toBe(80) })
})
