import { MATERIALS, WATER, isWater, matOf, mirrored, shapeOf, turned, turnOf, validTurn } from '../world/blocks.ts'
import type { World } from '../world/store.ts'
import type { Cell } from './history.ts'
export type Text = { pt: string; en: string }
/** A group of blocks that can be turned, mirrored and placed. Steps say in which order to build it. */
export type Model = { size: [x: number, y: number, z: number]; steps: { name: Text; cells: Cell[] }[] }
export type Kit = Model & { id: string; name: Text; place?: Text; about?: Text; lat?: number; lon?: number; own?: boolean }
export const allCells = (m: Model): Cell[] => m.steps.flatMap(s => s.cells)
const change = (m: Model, size: Model['size'], f: (c: Cell) => Cell): Model => ({ size, steps: m.steps.map(s => ({ name: s.name, cells: s.cells.map(f) })) })
/** A quarter turn to the right, seen from above. */
export const turnModel = (m: Model): Model => change(m, [m.size[2], m.size[1], m.size[0]], ([x, y, z, b]) => [m.size[2] - 1 - z, y, x, turned(b)])
export const mirrorModel = (m: Model): Model => change(m, m.size, ([x, y, z, b]) => [m.size[0] - 1 - x, y, z, mirrored(b)])
/** Adds the same blocks on the other side of a mirror. `at` is twice the place of the mirror. */
export type Twin = { axis: 'x' | 'z'; at: number }
export const twin = (cells: readonly Cell[], s: Twin | null): Cell[] => !s ? [...cells] : [...cells.flatMap(([x, y, z, b]) => { const X = s.axis === 'x' ? s.at - x : x, Z = s.axis === 'z' ? s.at - z : z; return X === x && Z === z ? [] : [[X, y, Z, s.axis === 'x' ? mirrored(b) : turned(mirrored(b), 2)] as const] }), ...cells]
export const moved = (m: Model, x: number, y: number, z: number): Cell[] => allCells(m).map(([a, b, c, d]) => [a + x, b + y, c + z, d])
/** Copies a part of the world. Air is left out, so that pasting never removes blocks.
 *  Where the player has built, only the building is copied, without the ground and trees around it. */
export function copyOf(w: World, a: readonly [number, number, number], b: readonly [number, number, number]): Model {
  const lo = a.map((v, i) => Math.min(v, b[i]!)), hi = a.map((v, i) => Math.max(v, b[i]!)); let cells: Cell[] = []
  for (let y = lo[1]!; y <= hi[1]!; y++) for (let z = lo[2]!; z <= hi[2]!; z++) for (let x = lo[0]!; x <= hi[0]!; x++) { const v = w.get(x, y, z); if (v && (!isWater(v) || w.edited(x, y, z))) cells.push([x - lo[0]!, y - lo[1]!, z - lo[2]!, v]) }
  const built = cells.filter(([x, y, z]) => w.edited(x + lo[0]!, y + lo[1]!, z + lo[2]!)); if (built.length) cells = built
  const least = [0, 1, 2].map(i => cells.reduce((n, c) => Math.min(n, c[i]!), 1e9)), most = [0, 1, 2].map(i => cells.reduce((n, c) => Math.max(n, c[i]!), 0)); cells = cells.map(([x, y, z, v]) => [x - least[0]!, y - least[1]!, z - least[2]!, v])
  return { size: [0, 1, 2].map(i => Math.max(1, most[i]! - least[i]! + 1)) as Model['size'], steps: [{ name: { pt: 'Tudo', en: 'All' }, cells }] }
}
/** Makes a kit from a copy: floor by floor, in at most ten steps. */
export function kitOf(m: Model, id: string, name: string): Kit {
  const cells = allCells(m), rows = [...new Set(cells.map(c => c[1]))].sort((a, b) => a - b), per = Math.ceil(rows.length / 10), steps: Kit['steps'] = []
  for (let i = 0; i < rows.length; i += per) { const lo = rows[i]!, hi = rows[Math.min(rows.length, i + per) - 1]!, n = i / per + 1; steps.push({ name: { pt: `Camada ${n}`, en: `Layer ${n}` }, cells: cells.filter(c => c[1] >= lo && c[1] <= hi) }) }
  return { id, name: { pt: name, en: name }, own: true, size: m.size, steps }
}
/** Kit files use names of materials, so that they stay readable and valid. */
export function writeKit(k: Kit): string {
  const keys = new Map(MATERIALS.map(m => [m.id, m.key])), used = [...new Set(allCells(k).map(c => matOf(c[3])))]
  return JSON.stringify({ format: 'orbe-kit', version: 1, name: k.name, size: k.size, materials: used.map(m => keys.get(m)), steps: k.steps.map(s => ({ name: s.name, blocks: s.cells.flatMap(([x, y, z, b]) => [x, y, z, used.indexOf(matOf(b)), shapeOf(b), turnOf(b)]) })) })
}
const text = (v: unknown): Text => { const o = (typeof v === 'object' && v ? v : { pt: v, en: v }) as Partial<Text>, s = (t: unknown, f: string) => (typeof t === 'string' && t.trim() ? t.trim().slice(0, 60) : f); return { pt: s(o.pt, 'Kit'), en: s(o.en, s(o.pt, 'Kit')) } }
/** Reads a kit file. Nothing in it is trusted: every number is checked. Returns null when it is not a kit. */
export function readKit(source: string, id: string): Kit | null {
  let f: Record<string, unknown>; try { f = JSON.parse(source) as Record<string, unknown> } catch { return null }
  if (!f || f.format !== 'orbe-kit' || f.version !== 1 || !Array.isArray(f.size) || !Array.isArray(f.materials) || !Array.isArray(f.steps) || f.steps.length > 200) return null
  const size = f.size.slice(0, 3) as number[]; if (size.length < 3 || !size.every((v, i) => Number.isInteger(v) && v > 0 && v <= (i === 1 ? 200 : 128))) return null
  const ids = f.materials.map(k => MATERIALS.find(m => m.key === k && !m.hidden)?.id), steps: Kit['steps'] = []; let n = 0
  for (const s of f.steps as { name?: unknown; blocks?: unknown }[]) {
    if (!s || !Array.isArray(s.blocks) || s.blocks.length % 6) return null
    const cells: Cell[] = [], v = s.blocks as number[]; if ((n += v.length / 6) > 200000) return null
    for (let i = 0; i < v.length; i += 6) { const [x, y, z, m, shape, turn] = v.slice(i, i + 6) as [number, number, number, number, number, number], id = ids[m]; if (![x, y, z, shape, turn].every(k => Number.isInteger(k) && k >= 0) || x >= size[0]! || y >= size[1]! || z >= size[2]! || !id || shape > 7 || !validTurn(shape, turn) || (id === WATER && shape)) return null; cells.push([x, y, z, id | shape << 7 | turn << 11]) }
    if (cells.length) steps.push({ name: text(s.name), cells })
  }
  return steps.length ? { id, name: text(f.name), size: size as Kit['size'], steps, own: true } : null
}
