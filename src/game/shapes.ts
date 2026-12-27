import { block, isPlant, matOf, Shape, shapeOf, turnOf } from '../world/blocks.ts'
import type { Hit } from '../world/store.ts'
export type P3 = [x: number, y: number, z: number]
export const TOOLS = ['block', 'line', 'floor', 'wall', 'room', 'box', 'part', 'copy', 'paste'] as const
export type Tool = typeof TOOLS[number]
export const MOST = 60000
/** Places for a tool between two points. `h` is the height chosen with the wheel. */
export function cellsOf(tool: Tool, a: P3, b: P3, h: number): P3[] {
  const out: P3[] = []
  if (tool === 'line') {
    const d = [b[0] - a[0], h, b[2] - a[2]], n = Math.max(...d.map(Math.abs)); for (let i = 0; i <= n; i++) out.push(n ? [a[0] + Math.round(d[0]! * i / n), a[1] + Math.round(d[1]! * i / n), a[2] + Math.round(d[2]! * i / n)] : a); return out
  }
  if (tool === 'wall') b = Math.abs(b[0] - a[0]) >= Math.abs(b[2] - a[2]) ? [b[0], b[1], a[2]] : [a[0], b[1], b[2]]
  const top = tool === 'floor' ? a[1] : a[1] + h, x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = Math.min(a[1], top), y1 = Math.max(a[1], top), z0 = Math.min(a[2], b[2]), z1 = Math.max(a[2], b[2])
  if ((x1 - x0 + 1) * (y1 - y0 + 1) * (z1 - z0 + 1) > MOST) return out
  for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (tool !== 'room' || x === x0 || x === x1 || y === y0 || y === y1 || z === z0 || z === z1) out.push([x, y, z])
  return out
}
/** Side the player looks to: 0 north, 1 east, 2 south, 3 west. */
export const facing = (yaw: number) => ((Math.round(-yaw / (Math.PI / 2)) % 4) + 4) % 4
/** Turn of a new block from the side that was hit and the view of the player. */
export function orient(shape: number, hit: Pick<Hit, 'nx' | 'ny' | 'nz' | 'fy'>, yaw: number, extra: number): number {
  const look = facing(yaw), high = hit.ny < 0 || (hit.ny === 0 && hit.fy > 0.5)
  if (shape === Shape.slab) return (high ? 4 : 0) ^ (extra & 1 ? 4 : 0)
  if (shape === Shape.stairs || shape === Shape.slope) return (look + extra & 3) + (high ? 4 : 0)
  if (shape === Shape.pillar) return ((hit.nx ? 1 : hit.nz ? 2 : 0) + extra) % 3
  if (shape === Shape.panel) return (hit.nx > 0 ? 3 : hit.nx < 0 ? 1 : hit.nz > 0 ? 0 : hit.nz < 0 ? 2 : look) + extra & 3
  if (shape === Shape.rail) return look + extra & 3
  return 0
}
/** Where a new block goes, and which block it becomes. Two equal slabs make a full block. */
export function placeAt(hit: Hit, mat: number, shape: number, yaw: number, extra: number): { x: number; y: number; z: number; b: number } {
  const b = block(mat, shape, orient(shape, hit, yaw, extra))
  if (isPlant(hit.b)) return { x: hit.x, y: hit.y, z: hit.z, b }
  if (shape === Shape.slab && shapeOf(hit.b) === Shape.slab && matOf(hit.b) === mat && hit.ny === (turnOf(hit.b) > 3 ? -1 : 1)) return { x: hit.x, y: hit.y, z: hit.z, b: block(mat) }
  return { x: hit.x + hit.nx, y: hit.y + hit.ny, z: hit.z + hit.nz, b }
}
