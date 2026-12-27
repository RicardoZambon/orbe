import { M, WATER } from './blocks.ts'
import { newColumn, type Earth } from './earth.ts'
import { hash } from './noise.ts'
import { Builder, layerOf, type SectionMesh } from './mesh.ts'
import { wrapX } from './geo.ts'
const LEAF: Record<string, number> = { jungle: M.canopy!, oak: M.leaves!, spruce: M.spruce!, frosted: M.frosted!, palm: M.frond!, acacia: M.olive!, blossom: M.blossom!, birch: M.leaves!, araucaria: M.spruce!, autumn: M.autumn!, cypress: M.spruce! }
/** A simple relief of distant land. Each cell is `step` blocks wide. Heights keep the tops of the hills. */
export function meshFar(e: Earth, x0: number, z0: number, step: number, n: number): SectionMesh {
  const p = n + 2, h = new Float32Array(p * p), mat = new Uint8Array(p * p), wet = new Uint8Array(p * p), c = newColumn(), out = new Builder(), sea = new Builder()
  for (let j = 0; j < p; j++) for (let i = 0; i < p; i++) {
    const X = x0 + (i - 1) * step, Z = z0 + (j - 1) * step, o = i + j * p
    e.column(X + (step >> 1), Z + (step >> 1), c); let y = c.y, m = c.snow && !c.w ? M.snow! : c.top
    if (c.w) { wet[o] = Math.min(6, c.w - c.y); if (c.snow) { y = c.w; m = M.ice!; wet[o] = 0 } else if (wet[o]! > 3) y = c.w - 8; h[o] = y; if (wet[o]) { mat[o] = m; h[o] = Math.min(y, c.w - 1); continue } }
    else if (LEAF[c.kind] && hash(wrapX(X) >> 2, Z >> 2, 51) < c.tree * (step > 4 ? 1.5 : 1)) { y += step > 4 ? 5 : 6; m = LEAF[c.kind]! }
    h[o] = y; mat[o] = m
  }
  const S = step * 16
  for (let j = 1; j <= n; j++) for (let i = 1; i <= n; i++) {
    const o = i + j * p, y = (h[o]! + 1) * 16, x = (i - 1) * S, z = (j - 1) * S, m = mat[o]!
    const quad = (b: Builder, pts: number[][], side: number, layer: number, kind: number, shade = 255) => { for (const [a, d, f] of pts) b.v(a!, d!, f!, layer, side, shade, 255, kind) }
    if (wet[o]) { const w = 62 * 16 + 14, lake = (h[o]! + wet[o]! + 1) * 16 - 2, t = wet[o]! > 3 ? Math.max(w, (h[o]! + 9) * 16 - 2) : lake; quad(sea, [[x, t, z], [x, t, z + S], [x + S, t, z + S], [x + S, t, z]], 2, layerOf(WATER, 2), 3, wet[o]! * 40); if (wet[o]! > 5) continue }
    quad(out, [[x, y, z], [x, y, z + S], [x + S, y, z + S], [x + S, y, z]], 2, layerOf(m, 2), 0)
    // Sides go down to the neighbour and a little further, to close the seam with the near blocks.
    for (const [side, di, dj] of [[0, 1, 0], [1, -1, 0], [4, 0, 1], [5, 0, -1]] as const) {
      const q = (h[o + di + dj * p]! + 1) * 16, low = Math.min(q, y) - ((i + di < 1 || j + dj < 1 || i + di > n || j + dj > n || y > q) ? 64 : 0); if (low >= y) continue
      const l = layerOf(m, side)
      quad(out, side === 0 ? [[x + S, low, z + S], [x + S, low, z], [x + S, y, z], [x + S, y, z + S]] : side === 1 ? [[x, low, z], [x, low, z + S], [x, y, z + S], [x, y, z]] : side === 4 ? [[x, low, z + S], [x + S, low, z + S], [x + S, y, z + S], [x, y, z + S]] : [[x + S, low, z], [x, low, z], [x, y, z], [x + S, y, z]], side, l, 0)
    }
  }
  return { solid: out.done(), water: sea.done() }
}
