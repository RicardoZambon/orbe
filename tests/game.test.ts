import { describe, expect, it } from 'vitest'
import { block, M, Shape, turned, WATER } from '../src/world/blocks.ts'
import { chunkKey, generate, SV } from '../src/world/gen.ts'
import { World } from '../src/world/store.ts'
import { Building } from '../src/game/building.ts'
import { emptied } from '../src/game/flood.ts'
import { History } from '../src/game/history.ts'
import { KITS } from '../src/game/kits.ts'
import { allCells, copyOf, kitOf, mirrorModel, moved, readKit, turnModel, writeKit } from '../src/game/model.ts'
import { Player } from '../src/game/player.ts'
import { pack, readWorld, unpack, writeWorld } from '../src/game/save.ts'
import { cellsOf, facing, orient, placeAt } from '../src/game/shapes.ts'
import { earth } from './helper.ts'
/** Flat ground: the top is at 64. */
const flat = (r = 1) => { const w = new World(); for (let z = 0; z <= 2 * r; z++) for (let x = 0; x <= 2 * r; x++) w.add({ cx: x, cz: 10 + z, low: 63, sections: [1, 1, 0, 0, 0, 0, 0, 0].map(v => v ? new Uint16Array(SV).fill(v) : 0) }); return w }
const still = { ahead: 0, side: 0, up: 0, run: false }
describe('history', () => {
  it('takes back and repeats a group as one step', () => {
    const w = flat(), h = new History(w), cells = cellsOf('box', [30, 64, 350], [35, 64, 354], 3).map(([x, y, z]) => [x, y, z, M.brick!] as const)
    expect(h.apply(cells)).toBe(6 * 5 * 4); expect(w.get(33, 66, 352)).toBe(M.brick); h.undo(); for (const [x, y, z] of cells) expect(w.get(x, y, z)).toBe(0); expect(h.canUndo).toBe(false); h.redo(); for (const [x, y, z] of cells) expect(w.get(x, y, z)).toBe(M.brick)
    h.undo(); h.apply([[1, 64, 330, M.lamp!]]); expect(h.canRedo).toBe(false)
  })
  it('takes back changes where the land is no longer loaded', () => { const w = flat(), h = new History(w); h.apply([[5, 64, 325, M.brick!]]); w.drop(chunkKey(0, 10)); h.undo(); expect(w.edits.get(chunkKey(0, 10))!.get(5 + 5 * 32 + 64 * 1024)).toBe(0) })
  it('removes a plant when its ground goes, and gives both back', () => { const w = flat(), h = new History(w), t = block(M.tuft!, Shape.plant); w.set(4, 64, 330, t); h.apply([[4, 63, 330, 0]]); expect(w.get(4, 64, 330)).toBe(0); h.undo(); expect(w.get(4, 64, 330)).toBe(t); expect(w.get(4, 63, 330)).toBe(1) })
})
describe('tools', () => {
  it('counts cells', () => { expect(cellsOf('line', [0, 5, 0], [6, 5, 0], 3)).toHaveLength(7); expect(cellsOf('wall', [0, 5, 0], [6, 5, 2], 3)).toHaveLength(28); expect(cellsOf('floor', [0, 5, 0], [6, 5, 2], 3)).toHaveLength(21); expect(cellsOf('room', [0, 0, 0], [4, 0, 4], 4)).toHaveLength(125 - 27); expect(cellsOf('box', [0, 0, 0], [99, 0, 99], 99)).toHaveLength(0) })
  it('turns new blocks to the player', () => { expect(facing(0)).toBe(0); expect(facing(-Math.PI / 2)).toBe(1); expect(facing(Math.PI)).toBe(2); expect(orient(Shape.stairs, { nx: 0, ny: 1, nz: 0, fy: 1 }, 0, 0)).toBe(0); expect(orient(Shape.stairs, { nx: 0, ny: -1, nz: 0, fy: 0 }, 0, 1)).toBe(5) })
  it('joins two slabs to one block', () => { const b = block(M.plank!, Shape.slab); expect(placeAt({ x: 1, y: 2, z: 3, b, t: 1, nx: 0, ny: 1, nz: 0, fy: 0.5 }, M.plank!, Shape.slab, 0, 0)).toEqual({ x: 1, y: 2, z: 3, b: M.plank }) })
})
describe('models', () => {
  const stairs = block(M.plank!, Shape.stairs, 0), m = { size: [3, 1, 2] as [number, number, number], steps: [{ name: { pt: 'a', en: 'a' }, cells: [[0, 0, 0, stairs], [2, 0, 1, M.brick!]] as const }] as never }
  it('turns the places and the blocks', () => { const t = turnModel(m); expect(t.size).toEqual([2, 1, 3]); expect(allCells(t)).toEqual([[1, 0, 0, turned(stairs)], [0, 0, 2, M.brick]]); let q = turnModel(t); q = turnModel(turnModel(q)); expect(q).toEqual(m) })
  it('mirrors twice to the same', () => { expect(mirrorModel(mirrorModel(m))).toEqual(m); expect(allCells(mirrorModel(m))[1]).toEqual([0, 0, 1, M.brick]) })
  it('copies and pastes over a chunk border', () => { const w = flat(), h = new History(w); h.apply([[31, 64, 340, stairs], [32, 65, 340, M.lamp!]]); const c = copyOf(w, [31, 64, 340], [32, 65, 340]); expect(allCells(c)).toHaveLength(2); h.apply(moved(c, 63, 70, 351)); expect(w.get(63, 70, 351)).toBe(stairs); expect(w.get(64, 71, 351)).toBe(M.lamp) })
  it('copies only what the player built, or all when nothing was built', () => { const w = flat(); w.set(5, 64, 330, M.brick!); w.set(6, 65, 331, M.brick!); const c = copyOf(w, [2, 60, 328], [9, 70, 335]); expect(c.size).toEqual([2, 2, 2]); expect(allCells(c)).toHaveLength(2); expect(allCells(copyOf(w, [20, 63, 328], [22, 66, 330]))).toHaveLength(9) })
  it('lets water back into a hole beside water', () => { const w = flat(); w.set(4, 63, 330, WATER); expect(emptied(w, [[5, 63, 330], [6, 63, 330], [6, 62, 330], [7, 64, 330]]).map(c => c[3])).toEqual([WATER, WATER, WATER, 0]) })
  it('writes and reads kits, and refuses broken files', () => {
    for (const k of KITS) { const r = readKit(writeKit(k), k.id)!; expect(allCells(r)).toEqual(allCells(k)); expect(r.steps.length).toBe(k.steps.length) }
    const good = JSON.parse(writeKit(KITS[0]!)); for (const bad of ['', '{}', 'null', JSON.stringify({ ...good, materials: ['nothing'] }), JSON.stringify({ ...good, size: [1, 1, 1] }), JSON.stringify({ ...good, steps: [{ blocks: [0, 0, 0, 0, 99, 0] }] }), JSON.stringify({ ...good, steps: [{ blocks: [1, 2] }] })]) expect(readKit(bad, 'x')).toBeNull()
  })
  it('makes a kit from a building, layer by layer', () => { const k = kitOf({ size: KITS[1]!.size, steps: KITS[1]!.steps }, 'mine', 'Minha'); expect(allCells(k)).toHaveLength(allCells(KITS[1]!).length); expect(k.steps.length).toBeLessThanOrEqual(10) })
})
describe('kits', () => {
  it('have nine different buildings, each with its place', () => { expect(KITS).toHaveLength(9); for (const k of KITS) { expect(k.steps.length).toBeGreaterThan(3); expect(new Set(allCells(k).map(c => c.slice(0, 3).join())).size).toBe(allCells(k).length); expect(k.name.pt && k.name.en).toBeTruthy(); if (k.id !== 'house') expect(k.lat).toBeDefined() } })
  it('can be built step by step in every turn', () => {
    for (const k of KITS) for (const [turns, mirror] of [[0, false], [1, false], [3, true]] as const) { const w = flat(1), h = new History(w), b = new Building(k, { kit: k.id, x: 20, y: 64, z: 340, turns, mirror }); h.apply(b.clearing(w)); let n = 0; b.check(w); while (!b.done && n++ < 20) { h.apply(b.left); b.check(w) } expect(b.done, k.id).toBe(true); expect(n).toBe(k.steps.length) }
  })
})
describe('saving', () => {
  it('packs every change without loss', () => { const e = new Map([[1024, 0], [262143, 16383], [70000, block(M.violet!, 7, 7)]]); expect(unpack(pack(e))).toEqual([...e].flat()) })
  it('gives back the same world from a file', () => {
    const w = new World(); w.add(generate(earth, 40, 190)); const h = new History(w); h.apply(cellsOf('box', [1285, 90, 6085], [1290, 90, 6090], 5).map(([x, y, z]) => [x, y, z, M.marble!] as const)); h.apply([[1286, 92, 6086, 0]])
    const f = readWorld(writeWorld({ chunks: new Map([...w.edits].map(([k, e]) => [k, pack(e)])), meta: { day: 3 } }))!, n = new World(); for (const [k, v] of f.chunks) n.restore(k, unpack(v)); n.add(generate(earth, 40, 190))
    const c = chunkKey(40, 190); expect(n.chunks.get(c)!.sections).toEqual(w.chunks.get(c)!.sections); expect(f.meta).toEqual({ day: 3 }); expect(readWorld('{"format":"orbe-world","version":1,"chunks":{"-4":"AAAA"}}')).toBeNull(); expect(readWorld('x')).toBeNull()
  })
})
describe('player', () => {
  const start = () => { const w = flat(), p = new Player(); p.x = 48; p.z = 370; p.y = 66; p.flying = false; return { w, p, run: (s: number, m = still) => { for (let i = 0; i < s * 60; i++) p.update(w, m, 1 / 60) } } }
  it('falls to the ground and stays there', () => { const { p, run } = start(); run(2); expect(p.y).toBeCloseTo(64, 1); expect(p.ground).toBe(true) })
  it('walks up slabs and stairs but not up walls', () => { const { w, p, run } = start(); run(1); for (let x = 40; x < 56; x++) { w.set(x, 64, 367, block(M.plank!, Shape.slab)); w.set(x, 64, 366, M.plank!); w.set(x, 65, 364, M.plank!); w.set(x, 64, 364, M.plank!); w.set(x, 66, 364, M.plank!); w.set(x, 64, 365, M.plank!) } run(2, { ...still, ahead: 1 }); expect(p.y).toBeCloseTo(65, 1); expect(p.z).toBeGreaterThan(365.2); expect(p.z).toBeLessThan(365.5) })
  it('jumps one block', () => { const { w, p, run } = start(); run(1); for (let x = 40; x < 56; x++) for (let z = 360; z < 368; z++) w.set(x, 64, z, M.plank!); run(1.2, { ...still, ahead: 1, up: 1 }); run(1); expect(p.y).toBeCloseTo(65, 1) })
  it('gets out when a block is placed on it', () => { const { w, p, run } = start(); run(1); w.set(48, 64, 370, M.brick!); w.set(47, 64, 370, M.brick!); w.set(47, 64, 369, M.brick!); w.set(48, 64, 369, M.brick!); run(0.2); expect(w.hits(...p.box())).toBe(false) })
})
