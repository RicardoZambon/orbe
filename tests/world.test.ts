import { describe, expect, it } from 'vitest'
import { block, boxesOf, M, mirrored, Shape, solid, turned, WATER } from '../src/world/blocks.ts'
import { newColumn, xOf, zOf } from '../src/world/earth.ts'
import { chunkKey, generate } from '../src/world/gen.ts'
import { latOf, lonOf, SEA, W } from '../src/world/geo.ts'
import { World } from '../src/world/store.ts'
import { meshSection } from '../src/world/mesh.ts'
import { sunAt } from '../src/world/sun.ts'
import { earth } from './helper.ts'
const col = (lat: number, lon: number) => ({ ...earth.column(Math.floor(xOf(lon)), Math.floor(zOf(lat)), newColumn()) })
const area = (cx: number, cz: number, r = 1, w = new World()) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) w.add(generate(earth, ((cx + i) % 512 + 512) % 512, cz + j)); return w }
describe('the real Earth', () => {
  it('turns places into blocks and back', () => { for (const [a, b] of [[-23.5, -46.6], [71, 179.9], [-54, -68], [0, -180]]) { expect(latOf(zOf(a!))).toBeCloseTo(a!, 6); expect(lonOf(xOf(b!))).toBeCloseTo(b!, 6) } })
  it('has land and sea in the right places', () => {
    for (const [n, a, b] of [['São Paulo', -23.5, -46.8], ['Cairo', 30, 31], ['Kansas', 38, -98], ['Alice Springs', -23.7, 133.8], ['Honshu', 36.5, 138.5], ['Madagascar', -19, 46.5], ['South Pole', -88, 10]] as const) expect(col(a, b).y, n).toBeGreaterThanOrEqual(SEA)
    for (const [n, a, b] of [['Atlantic', 0, -30], ['Pacific', 10, -150], ['Mediterranean', 35, 18], ['Gulf of Mexico', 25, -90], ['Black Sea', 43, 34]] as const) expect(col(a, b).w, n).toBe(SEA)
  })
  it('keeps the order of real heights', () => { const [ever, alt, sp, ama] = [col(27.98, 86.92), col(-17.5, -67.5), col(-23.5, -46.8), col(-3.5, -61)].map(c => c.y); expect(ever!).toBeGreaterThan(alt!); expect(alt!).toBeGreaterThan(sp! + 30); expect(sp!).toBeGreaterThan(ama! + 5) })
  it('gives ground and climate that fit', () => { expect(col(24, 10).top).toBe(M.sand); expect(col(-25, 129).top).toBe(M.redsand); expect(col(75, -40).snow).toBe(true); expect(['jungle', 'palm']).toContain(col(-5, -66).kind) })
  it('has high lakes', () => { const t = col(-15.8, -69.4); expect(t.w).toBeGreaterThan(SEA + 60) })
  it('gives the same blocks for the same place', () => { const a = generate(earth, 210, 190), b = generate(earth, 210, 190); expect(a).toEqual(b) })
  it('has no step at the edge of the map', () => { let most = 0; for (let z = 1500; z < 9500; z += 37) { const a = earth.column(W - 1, z, newColumn()).y, b = earth.column(0, z, newColumn()).y; most = Math.max(most, Math.abs(a - b)) } expect(most).toBeLessThan(6); expect(earth.column(-1, 3000, newColumn())).toEqual(earth.column(W - 1, 3000, newColumn())) })
  it('grows trees across chunk borders', () => {
    // Every leaf at a border must have the same tree on the other side. Two chunks agree when the whole area has no cut trunk.
    const w = area(190, 192), cuts: string[] = []; for (let y = SEA; y < 110; y++) for (let k = 0; k < 32; k++) for (const x of [190 * 32 - 1, 190 * 32 + 31]) { const z = 192 * 32 + k, a = w.get(x, y, z), b = w.get(x + 1, y, z); if (a === M.canopy && w.get(x - 1, y, z) === a && w.get(x, y, z - 1) === a && w.get(x, y, z + 1) === a && w.get(x - 2, y, z) === a && w.get(x, y - 1, z) === a && b === 0 && w.get(x + 1, y, z + 1) === 0 && w.get(x + 1, y, z - 1) === 0) cuts.push(`${x},${y},${z}`) } expect(cuts.length).toBeLessThan(4)
  })
})
describe('blocks', () => {
  it('turns four times back to the start, and mirrors twice', () => { for (let s = 0; s < 7; s++) for (let t = 0; t < 8; t++) { if (s === Shape.pillar && t > 2) continue; const b = block(M.plank!, s, t); expect(turned(turned(turned(turned(b))))).toBe(b); expect(mirrored(mirrored(b))).toBe(b); if (s !== 0) expect(boxesOf(b).length).toBeGreaterThan(0) } })
  it('turns the shape like the name says', () => { const n = boxesOf(block(M.plank!, Shape.panel, 0))[0]!, e = boxesOf(turned(block(M.plank!, Shape.panel, 0)))[0]!; expect(n.slice(0, 6)).toEqual([0, 0, 0, 16, 16, 4]); expect(e).toEqual([12, 0, 0, 16, 16, 16]) })
})
describe('edits', () => {
  it('marks the neighbours of a block on a border', () => {
    const w = area(100, 190), seen = new Set<string>(); w.onDirty = (x, z, s) => seen.add(`${x},${z},${s}`)
    w.set(100 * 32, 160, 190 * 32 + 31, M.brick!); for (const k of ['100,190,5', '99,190,5', '100,191,5', '99,191,5', '100,190,4', '99,190,4']) expect(seen).toContain(k)
  })
  it('works across the edge of the map', () => {
    const w = area(0, 190), seen = new Set<string>(); w.onDirty = (x, z) => seen.add(`${x},${z}`)
    expect(w.set(-1, 200, 190 * 32 + 5, M.brick!)).toBe(0); expect(w.get(W - 1, 200, 190 * 32 + 5)).toBe(M.brick); expect(w.get(-1, 200, 190 * 32 + 5)).toBe(M.brick); expect(seen).toContain('0,190'); expect(seen).toContain('511,190')
    expect(w.edits.get(chunkKey(511, 190))!.size).toBe(1); const h = w.ray(2.5, 200.5, 190 * 32 + 5.5, -1, 0, 0, 10)!; expect(h).toMatchObject({ x: -1, nx: 1, b: M.brick }); expect(w.padded(0, 190, 6)!.blocks[(8 + 1) * 34 * 34 + 6 * 34]).toBe(M.brick)
  })
  it('stay when land is unloaded and loaded again', () => { const w = area(50, 190); w.set(50 * 32 + 3, 150, 190 * 32 + 4, M.lamp!); w.drop(chunkKey(50, 190)); expect(w.get(50 * 32 + 3, 150, 190 * 32 + 4)).toBe(0); w.add(generate(earth, 50, 190)); expect(w.get(50 * 32 + 3, 150, 190 * 32 + 4)).toBe(M.lamp); expect(w.lamps.get(chunkKey(50, 190))!.size).toBe(1) })
  it('refuses the last layer and places outside the world', () => { const w = area(50, 190); expect(w.set(1600, 0, 190 * 32, 0)).toBe(-1); expect(w.set(1600, 256, 190 * 32, 1)).toBe(-1); expect(w.set(9000, 80, 190 * 32, 1)).toBe(-1) })
  it('touches the shape of blocks', () => { const w = area(50, 190), z = 190 * 32 + 4; w.set(1603, 200, z, block(M.plank!, Shape.slab)); expect(w.hits(1603.2, 200.4, z + 0.2, 1603.8, 202, z + 0.8)).toBe(true); expect(w.hits(1603.2, 200.5, z + 0.2, 1603.8, 202, z + 0.8)).toBe(false); expect(w.ray(1603.5, 203, z + 0.5, 0, -1, 0, 9)!.t).toBeCloseTo(2.5) })
})
describe('mesh', () => {
  const P = 34, empty = () => new Uint16Array(P ** 3), tops = new Uint8Array(P * P), put = (a: Uint16Array, x: number, y: number, z: number, b: number) => { a[(y + 1) * P * P + (z + 1) * P + x + 1] = b }
  it('draws six faces for one block and joins equal faces', () => { const a = empty(); put(a, 5, 5, 5, M.brick!); expect(meshSection(a, tops, 0).solid!.quads).toBe(6); for (let x = 0; x < 32; x++) for (let z = 0; z < 32; z++) put(a, x, 9, z, M.brick!); expect(meshSection(a, tops, 0).solid!.quads).toBeLessThan(40) })
  it('hides faces towards a solid neighbour in the next section', () => { const a = empty(); put(a, 31, 5, 5, M.brick!); put(a, 32, 5, 5, M.brick!); expect(meshSection(a, tops, 0).solid!.quads).toBe(5) })
  it('turns all faces outwards', () => {
    for (let s = 0; s < 7; s++) for (let t = 0; t < 8; t++) { const a = empty(); put(a, 3, 3, 3, block(M.plank!, s, s === Shape.pillar ? t % 3 : t)); const m = meshSection(a, tops, 0).solid!; let vol = 0
      for (let q = 0; q < m.quads; q++) { const v = [0, 1, 2, 3].map(k => [0, 1, 2].map(c => m.a[(q * 4 + k) * 4 + c]! / 16 - 3)); for (const [i, j, k] of [[0, 1, 2], [0, 2, 3]] as const) { const [A, B, C] = [v[i]!, v[j]!, v[k]!]; vol += (A[0]! * (B[1]! * C[2]! - B[2]! * C[1]!) - A[1]! * (B[0]! * C[2]! - B[2]! * C[0]!) + A[2]! * (B[0]! * C[1]! - B[1]! * C[0]!)) / 6 } }
      const want = s === Shape.slope ? 0.5 : boxesOf(block(M.plank!, s, s === Shape.pillar ? t % 3 : t)).reduce((n, b) => n + (b[3] - b[0]) * (b[4] - b[1]) * (b[5] - b[2]) / 4096, 0); expect(vol, `shape ${s} turn ${t}`).toBeCloseTo(want, 3) }
  })
})
it('puts the sun where it belongs', () => { const x = xOf(0); expect(sunAt(x, zOf(0), 12, 80)[1]).toBeGreaterThan(0.99); expect(sunAt(x, zOf(70), 12, 355)[1]).toBeLessThan(0); expect(sunAt(x, zOf(70), 0, 172)[1]).toBeGreaterThan(0); expect(sunAt(x, zOf(-30), 12, 80)[2]).toBeLessThan(0); expect(sunAt(xOf(0), zOf(0), 7, 80)[0]).toBeGreaterThan(0) })
it('knows water is not solid', () => { expect(solid(WATER)).toBe(false) })
