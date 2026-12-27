import { W } from './geo.ts'
/** Seeded noise that repeats after one turn around the world, so that the two map edges fit. Cell sizes are powers of two. */
export function hash(x: number, z: number, s: number): number {
  let h = Math.imul(x, 374761393) + Math.imul(z, 668265263) + Math.imul(s, 1274126177) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177); h = Math.imul(h ^ (h >>> 16), 1911520717)
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296
}
const GX = new Float32Array(64), GZ = new Float32Array(64)
for (let i = 0; i < 64; i++) { GX[i] = Math.cos(i / 64 * Math.PI * 2); GZ[i] = Math.sin(i / 64 * Math.PI * 2) }
/** Smooth noise from about -1 to 1. */
export function noise(x: number, z: number, cell: number, s: number): number {
  const n = W / cell, fx = x / cell, fz = z / cell, ix = Math.floor(fx), iz = Math.floor(fz), u = fx - ix, v = fz - iz
  const a = ((ix % n) + n) % n, b = a + 1 === n ? 0 : a + 1
  const su = u * u * u * (u * (u * 6 - 15) + 10), sv = v * v * v * (v * (v * 6 - 15) + 10)
  const g = (i: number, j: number, p: number, q: number) => { const k = (hash(i, j, s) * 64) | 0; return GX[k]! * p + GZ[k]! * q }
  const t = g(a, iz, u, v), r = g(b, iz, u - 1, v), l = g(a, iz + 1, u, v - 1), m = g(b, iz + 1, u - 1, v - 1)
  return (t + (r - t) * su + (l + (m - l) * su - t - (r - t) * su) * sv) * 1.5
}
