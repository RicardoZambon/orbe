import { describe, expect, it } from 'vitest'
import { Building } from '../src/game/building.ts'
import { emptied } from '../src/game/flood.ts'
import { History } from '../src/game/history.ts'
import { KITS } from '../src/game/kits.ts'
import { allCells, copyOf } from '../src/game/model.ts'
import { FAR, Stream } from '../src/render/stream.ts'
import { block, isWater, M, Shape, WATER } from '../src/world/blocks.ts'
import { newColumn } from '../src/world/earth.ts'
import { chunkKey, generate, growTree, SV, treeAt } from '../src/world/gen.ts'
import { H, W } from '../src/world/geo.ts'
import { meshSection, type SectionMesh } from '../src/world/mesh.ts'
import { World } from '../src/world/store.ts'
import { earth } from './helper.ts'
const flat = (sections = [1, 1, 0, 0, 0, 0, 0, 0]) => { const w = new World(); for (let z = 0; z < 3; z++) for (let x = 0; x < 3; x++) w.add({ cx: x, cz: 10 + z, low: 0, sections: sections.map(v => v ? new Uint16Array(SV).fill(v) : 0) }); return w }
describe('what is drawn', () => {
  /** A stream without workers, and the meshes that it shows. */
  const start = () => {
    const w = new World(), s = new Stream(w, 0, new Uint8Array(), [], earth), shown = new Map<string, SectionMesh>(); s.radius = 2; s.farRange = [-FAR[0].size * 2, -FAR[1].size * 2]
    s.onMesh = (ux, cz, n, m) => { if (n >= 0) shown.set(`${ux},${cz},${n}`, m) }
    s.onDrop = k => { for (const q of shown.keys()) { const [u, c] = q.split(',').map(Number); if (chunkKey(((u! % 512) + 512) % 512, c!) === k) shown.delete(q) } }
    const go = async (x: number, z: number) => { for (let i = 0; i < 4000; i++) { s.update(x, z); await new Promise(r => setTimeout(r)); if (!s.pending) { for (let k = 0; k < 60; k++) s.update(x, z); if (!s.pending) return } } throw new Error('not settled') }
    const wrong = () => { let n = 0; for (const [k, m] of shown) { const [u, c, q] = k.split(',').map(Number), p = w.padded(((u! % 512) + 512) % 512, c!, q!); if (p && (meshSection(p.blocks, p.tops, q!, p.deep).solid?.quads ?? 0) !== (m.solid?.quads ?? 0)) n++ } return n }
    return { w, s, go, wrong, shown }
  }
  const cx = 200, cz = 190, x = cx * 32 + 16, z = cz * 32 + 16
  it('is right after an undo from far away', async () => {
    const { w, go, wrong, shown } = start(), h = new History(w); await go(x, z)
    h.apply([[x, 150, z, M.brick!], [x + 1, 150, z, M.brick!]]); await go(x, z); expect(shown.get(`${cx},${cz},4`)?.solid?.quads).toBeGreaterThan(0)
    for (const step of [3, 4, 5]) { await go(x + step * 32, z); h.undo(); await go(x + step * 32, z); await go(x, z); expect(wrong()).toBe(0); expect(shown.get(`${cx},${cz},4`)?.solid?.quads ?? 0).toBe(0); h.redo(); await go(x, z); expect(wrong()).toBe(0) }
  }, 60000)
  it('is right when a chunk next to a drawn one changes while it is not loaded', async () => {
    const { w, go, wrong } = start(), h = new History(w), b = cx * 32; await go(x, z); h.apply([[b - 1, 150, z, M.brick!]]); h.apply([[b, 150, z, M.brick!]]); await go(x, z)
    await go(x + 5 * 32 - 16, z); h.undo(); h.undo(); await go(x, z); expect(wrong()).toBe(0)
  }, 60000)
  it('counts the depth of water across a section border', () => {
    const w = flat([1, WATER, WATER, 0, 0, 0, 0, 0]); for (let k = 352; k < 384; k++) for (let i = 32; i < 64; i++) for (let y = 65; y < 96; y++) w.set(i, y, k, 0)
    const p = w.padded(1, 11, 2)!, m = meshSection(p.blocks, p.tops, 2, p.deep).water!; expect(Math.max(...m.b.filter((_, i) => i % 4 === 1))).toBe(240)
  })
})
describe('edits', () => {
  it('leaves no air under water when the ground of seaweed goes', () => {
    const w = flat([1, WATER, WATER, 0, 0, 0, 0, 0]), h = new History(w); w.set(40, 32, 330, block(M.kelp!, Shape.plant)); h.apply(emptied(w, [[40, 31, 330]]))
    expect(isWater(w.get(40, 31, 330))).toBe(true); expect(isWater(w.get(40, 32, 330))).toBe(true); h.undo(); expect(w.get(40, 32, 330)).toBe(block(M.kelp!, Shape.plant))
  })
  it('clears seaweed to water before a kit', () => { const w = flat([1, WATER, 0, 0, 0, 0, 0, 0]); w.set(40, 40, 340, block(M.kelp!, Shape.plant)); const b = new Building(KITS[0]!, { kit: 'house', x: 36, y: 38, z: 336, turns: 0, mirror: false }); expect(b.clearing(w).find(c => c[0] === 40 && c[1] === 40 && c[2] === 340)?.[3] ?? WATER).toBe(WATER) })
  it('does not take restored ground for a building', () => {
    const w = flat(), h = new History(w); h.apply([[40, 63, 330, 0]]); h.undo(); expect(allCells(copyOf(w, [36, 63, 326], [45, 63, 335]))).toHaveLength(100)
    // The same after the chunk was away.
    const key = chunkKey(1, 10); w.drop(key); w.add({ cx: 1, cz: 10, low: 0, sections: [1, 1, 0, 0, 0, 0, 0, 0].map(v => v ? new Uint16Array(SV).fill(v) : 0) }); expect(allCells(copyOf(w, [36, 63, 326], [45, 63, 335]))).toHaveLength(100)
    h.apply([[40, 63, 330, M.brick!]]); expect(allCells(copyOf(w, [36, 63, 326], [45, 63, 335]))).toHaveLength(1)
  })
})
describe('edge of the map', () => {
  it('grows the same tree from both sides', () => {
    const c = newColumn(); let n = 0
    for (let tz = 20; tz < H / 4 - 20; tz++) for (const tx of [-2, -1]) { const t = treeAt(earth, tx, tz, c); if (!t) continue; n++; const a: string[] = [], b: string[] = []; growTree(c.kind, t.x, c.y, t.z, (x, y, z, m) => a.push(`${x + W},${y},${z},${m}`)); growTree(c.kind, t.x + W, c.y, t.z, (x, y, z, m) => b.push(`${x},${y},${z},${m}`)); expect(a).toEqual(b) }
    expect(n).toBeGreaterThan(5); expect(generate(earth, 0, 73).sections).toHaveLength(8)
  })
})
