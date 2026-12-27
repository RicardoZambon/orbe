import { block, M, mirrored, Shape, turned, WATER } from '../world/blocks.ts'
import type { Hit } from '../world/store.ts'
import type { Cell } from './history.ts'
import type { Text } from './model.ts'
import type { P3 } from './shapes.ts'
/** Large pieces on one common grid. A room is 5 blocks wide and shares its border with the next room, so the grid step is 4.
 *  A floor of a house is 4 high: one block of floor and three blocks of wall. */
export const STEP = 4
export type Group = 'house' | 'roofs' | 'outside'
export type Part = { id: string; name: Text; group: Group; /** The material in the pictures and for the first use. */ like: string; /** The piece stands on one side of the room, and that side follows the aim. */ side?: boolean; build: (b: number) => Cell[] }
const m = (k: string) => M[k]!, N = 0, E = 1, S = 2, O = 3
type Put = { put: (x: number, y: number, z: number, b: number) => Put; box: (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, b: number) => Put; cells: () => Cell[] }
const sheet = (): Put => {
  const at = new Map<string, Cell>(), p: Put = { put: (x, y, z, b) => { at.set(`${x},${y},${z}`, [x, y, z, b]); return p }, box: (x0, y0, z0, x1, y1, z1, b) => { for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) p.put(x, y, z, b); return p }, cells: () => [...at.values()] }
  return p
}
const as = (b: number, s: number, t = 0) => block(b & 127, s, t)
const wall = (b: number) => sheet().box(0, 1, 0, 4, 3, 0, b)
/** Half of a gable roof: low over the north wall, high in the middle of a house of two rooms. */
const half = (b: number) => { const p = sheet(); for (let i = 0; i < 5; i++) p.box(0, i - 1, i - 1, 4, i - 1, i - 1, as(b, Shape.slope, S)); return p.box(0, 4, 4, 4, 4, 4, as(b, Shape.slab)) }
const flower = (k: string) => block(m(k), Shape.plant)
export const PARTS: Part[] = [
  { id: 'floor', group: 'house', like: 'plank', name: { pt: 'Piso', en: 'Floor' }, build: b => sheet().box(0, 0, 0, 4, 0, 4, b).cells() },
  { id: 'wall', group: 'house', like: 'plaster', side: true, name: { pt: 'Parede', en: 'Wall' }, build: b => wall(b).cells() },
  { id: 'window', group: 'house', like: 'plaster', side: true, name: { pt: 'Parede com janela', en: 'Wall with window' }, build: b => wall(b).box(1, 2, 0, 3, 2, 0, block(m('glass'), Shape.panel, N)).cells() },
  { id: 'door', group: 'house', like: 'plaster', side: true, name: { pt: 'Parede com porta', en: 'Wall with door' }, build: b => wall(b).box(2, 1, 0, 2, 2, 0, 0).put(1, 2, 0, block(m('glass'), Shape.panel, N)).put(3, 2, 0, block(m('glass'), Shape.panel, N)).cells() },
  { id: 'arch', group: 'house', like: 'ashlar', side: true, name: { pt: 'Arco', en: 'Arch' }, build: b => wall(b).box(1, 1, 0, 3, 3, 0, 0).put(1, 3, 0, as(b, Shape.stairs, O + 4)).put(3, 3, 0, as(b, Shape.stairs, E + 4)).put(2, 3, 0, as(b, Shape.slab, 4)).cells() },
  { id: 'column', group: 'house', like: 'marble', side: true, name: { pt: 'Colunas', en: 'Columns' }, build: b => sheet().box(0, 1, 0, 0, 3, 0, as(b, Shape.pillar)).box(4, 1, 0, 4, 3, 0, as(b, Shape.pillar)).cells() },
  { id: 'steps', group: 'house', like: 'plank', name: { pt: 'Escada', en: 'Stairs' }, build: b => { const p = sheet().box(1, 4, 1, 3, 4, 4, 0); for (let i = 0; i < 4; i++) p.box(1, i + 1, 4 - i, 3, i + 1, 4 - i, as(b, Shape.stairs, N)); return p.box(1, 2, 4, 3, 3, 4, 0).cells() } },
  { id: 'fence', group: 'house', like: 'plankwhite', side: true, name: { pt: 'Grade', en: 'Railing' }, build: b => sheet().box(0, 1, 0, 4, 1, 0, as(b, Shape.rail, N)).cells() },
  { id: 'table', group: 'house', like: 'plankdark', name: { pt: 'Mesa e bancos', en: 'Table and stools' }, build: b => sheet().put(2, 1, 2, as(b, Shape.pillar)).box(1, 2, 2, 3, 2, 2, as(b, Shape.slab)).put(1, 1, 1, as(b, Shape.slab)).put(3, 1, 1, as(b, Shape.slab)).put(1, 1, 3, as(b, Shape.slab)).put(3, 1, 3, as(b, Shape.slab)).cells() },
  { id: 'slope', group: 'roofs', like: 'claytile', side: true, name: { pt: 'Meia água', en: 'Half roof' }, build: b => half(b).cells() },
  { id: 'gable', group: 'roofs', like: 'claytile', side: true, name: { pt: 'Meia água com empena', en: 'Half roof with end wall' }, build: b => { const p = sheet(); for (let z = 1; z < 5; z++) p.box(0, 0, z, 0, z - 1, z, m('plaster')); for (const c of half(b).cells()) p.put(...c as [number, number, number, number]); return p.cells() } },
  { id: 'spire', group: 'roofs', like: 'slate', name: { pt: 'Telhado de torre', en: 'Tower roof' }, build: b => {
    const p = sheet(); for (let i = 0; i < 3; i++) { const a = i - 1, c = 5 - i, y = i * 2; for (let k = a; k <= c; k++) p.put(k, y, a, as(b, Shape.slope, S)).put(k, y, c, as(b, Shape.slope, N)).put(a, y, k, as(b, Shape.slope, E)).put(c, y, k, as(b, Shape.slope, O)); if (i < 2) p.box(a + 1, y + 1, a + 1, c - 1, y + 1, c - 1, b).box(a + 2, y + 1, a + 2, c - 2, y + 1, c - 2, 0); else p.put(2, y, 2, b) }
    return p.put(2, 5, 2, as(b, Shape.pillar)).put(2, 6, 2, block(m('iron'), Shape.pillar)).cells()
  } },
  { id: 'battlement', group: 'roofs', like: 'ashlar', side: true, name: { pt: 'Ameias', en: 'Battlement' }, build: b => sheet().box(0, 0, 0, 4, 1, 0, b).put(0, 2, 0, b).put(2, 2, 0, b).put(4, 2, 0, b).put(1, 2, 0, 0).put(3, 2, 0, 0).cells() },
  { id: 'terrace', group: 'roofs', like: 'plank', name: { pt: 'Terraço', en: 'Terrace' }, build: b => sheet().box(0, 0, 0, 4, 0, 4, b).box(0, 1, 0, 4, 1, 0, as(b, Shape.rail, N)).cells() },
  { id: 'path', group: 'outside', like: 'cobble', name: { pt: 'Caminho', en: 'Path' }, build: b => { const p = sheet(); for (let z = 0; z < 5; z++) for (let x = 1; x < 4; x++) p.put(x, -1, z, b); return p.box(1, 0, 0, 3, 1, 4, 0).cells() } },
  { id: 'pool', group: 'outside', like: 'ashlar', name: { pt: 'Tanque de água', en: 'Water basin' }, build: b => sheet().box(0, -2, 0, 4, 0, 4, b).box(1, -1, 1, 3, -1, 3, WATER).box(1, 0, 1, 3, 0, 3, 0).box(0, 0, 0, 4, 0, 0, as(b, Shape.slab)).box(0, 0, 4, 4, 0, 4, as(b, Shape.slab)).box(0, 0, 0, 0, 0, 4, as(b, Shape.slab)).box(4, 0, 0, 4, 0, 4, as(b, Shape.slab)).cells() },
  { id: 'bed', group: 'outside', like: 'brick', name: { pt: 'Canteiro', en: 'Flower bed' }, build: b => sheet().box(0, 0, 0, 4, 0, 4, b).box(1, 0, 1, 3, 0, 3, m('meadow')).put(1, 1, 1, flower('poppy')).put(3, 1, 1, flower('daisy')).put(2, 1, 2, flower('violet')).put(1, 1, 3, flower('daisy')).put(3, 1, 3, flower('poppy')).put(2, 1, 1, flower('fern')).put(2, 1, 3, flower('tuft')).cells() },
  { id: 'light', group: 'outside', like: 'iron', name: { pt: 'Poste de luz', en: 'Street lamp' }, build: b => sheet().put(2, 0, 2, as(b, Shape.slab)).box(2, 0, 2, 2, 3, 2, as(b, Shape.pillar)).put(2, 4, 2, m('lamp')).put(2, 5, 2, as(b, Shape.slab)).cells() },
  { id: 'tree', group: 'outside', like: 'leaves', name: { pt: 'Árvore', en: 'Tree' }, build: b => { const p = sheet(), g = [24, 25, 26, 27, 29, 30, 34, 70].includes(b & 127) ? b & 127 : m('leaves'); for (let y = 3; y < 7; y++) for (let z = 0; z < 5; z++) for (let x = 0; x < 5; x++) { const d = Math.hypot(x - 2, z - 2), r = y === 3 ? 2.3 : y === 6 ? 1.1 : 2.6; if (d <= r) p.put(x, y, z, g) } return p.box(2, 0, 2, 2, 4, 2, m('trunk')).cells() } },
  { id: 'bridge', group: 'outside', like: 'plank', name: { pt: 'Ponte', en: 'Bridge' }, build: b => sheet().box(1, 0, 0, 3, 0, 4, b).box(1, 1, 0, 1, 1, 4, as(b, Shape.rail, O)).box(3, 1, 0, 3, 1, 4, as(b, Shape.rail, E)).cells() },
]
export const partOf = (id: string) => PARTS.find(p => p.id === id)
/** The blocks of a piece in its room, after some quarter turns to the right around the middle of the room. */
export function partCells(p: Part, mat: number, turns: number, flip = false): Cell[] {
  let c = p.build(mat); if (flip) c = c.map(([x, y, z, b]) => [4 - x, y, z, mirrored(b)] as const); for (let i = 0; i < (turns & 3); i++) c = c.map(([x, y, z, b]) => [4 - z, y, x, turned(b)] as const); return c
}
/** The end wall stands on the end of the roof that is near the aim. */
export const flips = (p: Part, along: number, mirror: boolean) => (p.id === 'gable' && along > 0.5) !== mirror
/** Which room of the grid is meant, and which of its sides is near. The first piece starts a grid under the aim. */
export function roomAt(hit: Hit, dir: readonly [number, number, number], eye: readonly [number, number, number], grid: P3 | null): { at: P3; side: number; along: number[] } {
  // The point itself, a little outside of the block that was hit.
  const px = eye[0] + dir[0] * hit.t + hit.nx * 0.01, pz = eye[2] + dir[2] * hit.t + hit.nz * 0.01, top = hit.y + (hit.ny > 0 ? 1 : 0)
  if (!grid) return { at: [Math.floor(px) - 2, top, Math.floor(pz) - 2], side: -1, along: [0, 0, 0, 0] }
  // A room starts in the middle of its border block, so that both sides of a wall belong to different rooms.
  const u = (px - grid[0] - 0.5) / STEP, v = (pz - grid[2] - 0.5) / STEP, i = Math.floor(u), k = Math.floor(v), a = u - i, b = v - k, h = top - grid[1]
  const level = hit.ny > 0 ? Math.floor((h + (h < 0 ? 2 : 0)) / STEP) : Math.max(h < 0 && h > -3 ? 0 : -99, Math.floor(h / STEP)), d = [b, 1 - a, 1 - b, a], side = d.indexOf(Math.min(...d))
  return { at: [grid[0] + i * STEP, grid[1] + level * STEP, grid[2] + k * STEP], side, along: [a, b, 1 - a, 1 - b] }
}
