import { DataArrayTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat, SRGBColorSpace } from 'three'
import { MATERIALS, type Material } from '../world/blocks.ts'
import { hash } from '../world/noise.ts'
/** All block pictures are painted here in code: soft brush strokes, a worn edge, no image files. */
export const PX = 64
const wrap = (v: number, n: number) => ((v % n) + n) % n
/** Smooth noise that repeats after one block. `n` and `m` are the number of cells across and down. */
function vn(x: number, y: number, n: number, m: number, s: number) {
  const u = x / PX * n, v = y / PX * m, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, p = a * a * (3 - 2 * a), q = b * b * (3 - 2 * b)
  const g = (k: number, l: number) => hash(wrap(k, n), wrap(l, m), s)
  return (g(i, j) * (1 - p) + g(i + 1, j) * p) * (1 - q) + (g(i, j + 1) * (1 - p) + g(i + 1, j + 1) * p) * q - 0.5
}
/** Distance to the nearest and second point of a repeating point set, and the number of the cell. */
function cells(x: number, y: number, n: number, s: number): [number, number, number] {
  const u = x / PX * n, v = y / PX * n, i = Math.floor(u), j = Math.floor(v); let a = 9, b = 9, id = 0
  for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) { const k = wrap(i + p, n), l = wrap(j + q, n), d = Math.hypot(i + p + 0.15 + hash(k, l, s) * 0.7 - u, j + q + 0.15 + hash(k, l, s + 1) * 0.7 - v); if (d < a) { b = a; a = d; id = hash(k, l, s + 2) } else if (d < b) b = d }
  return [a, b, id]
}
/** What a drawing gives for one pixel: light change, warm or cool change, and alpha. */
type Ink = [light: number, warm?: number, alpha?: number, color?: number]
const line = (v: number, w: number) => v < w ? 1 - v / w : 0
function ink(m: Material, x: number, y: number, side: boolean): Ink {
  const s = m.id * 7, up = PX - 1 - y
  switch (m.draw) {
    case 'strata': { const w = y + vn(x, y, 3, 3, s) * 14; return side ? [vn(3, w, 1, 9, s + 1) * 0.24 + vn(x, y, 5, 22, s + 2) * 0.12] : [vn(x, y, 5, 5, s) * 0.16 + vn(x, y, 14, 14, s + 1) * 0.1] }
    case 'crumbs': { const [a, , id] = cells(x, y, 7, s); return [vn(x, y, 6, 6, s) * 0.14 + (a < 0.3 && id > 0.55 ? (id - 0.72) * 0.7 : 0)] }
    case 'grass': return [vn(x, y, 22, 7, s) * 0.17 + vn(x, y, 7, 20, s + 1) * 0.15 + vn(x, y, 3, 3, s + 2) * 0.1, vn(x, y, 4, 4, s + 3) * 0.12]
    case 'dunes': return [Math.sin((y + vn(x, y, 3, 2, s) * 16) / PX * Math.PI * 12) * 0.022 + vn(x, y, 5, 12, s) * 0.06, vn(x, y, 2, 2, s) * 0.05]
    case 'pebbles': { const [a, b, id] = cells(x, y, 5, s), e = b - a; return [(id - 0.5) * 0.22 + (e < 0.12 ? -0.26 * (1 - e / 0.12) : 0.08 - a * 0.18), (id - 0.5) * 0.1] }
    case 'soft': return [vn(x, y, 4, 12, s) * 0.06 + vn(x, y, 12, 5, s + 1) * 0.05 + vn(x, y, 2, 2, s + 2) * 0.05]
    case 'cracks': { const [a, b] = cells(x, y, 3, s); return [(b - a < 0.05 ? 0.13 : 0) + vn(x, y, 4, 4, s) * 0.12 - a * 0.05] }
    case 'bark': return [vn(x, y, 15, 3, s) * 0.34 + vn(x, y, 7, 2, s + 1) * 0.18]
    case 'rings': { const d = Math.max(Math.abs(x - 31.5), Math.abs(y - 31.5)) * 0.55 + Math.hypot(x - 31.5, y - 31.5) * 0.45 + vn(x, y, 5, 5, s) * 4; return d > 28 ? [-0.32] : [0.2 + Math.sin(d * 1.25) * 0.09 + vn(x, y, 9, 9, s) * 0.06, 0.05] }
    case 'birch': { const d = vn(x, y, 5, 14, s); return [d > 0.24 ? -0.62 : vn(x, y, 12, 4, s + 1) * 0.1] }
    case 'bands': return [(y % 11 < 2 ? -0.2 : 0) + vn(x, y, 14, 6, s) * 0.18 + (y % 11) * 0.012]
    case 'leaves': { // Short strokes in two directions, like dabs of a brush.
      const a = vn(x + y, y - x, 16, 16, s), b = vn(x * 2 + y, y, 22, 8, s + 1), [d, , id] = cells(x, y, 10, s + 2); return [(d < 0.42 ? (id - 0.35) * 0.3 : -0.1) + a * 0.12 + b * 0.16 + vn(x, y, 3, 3, s + 5) * 0.12, (id - 0.5) * 0.14] }
    case 'fir': { const r = Math.floor(y / 10.67), w = wrap(y, 10.67) / 10.67, z = Math.abs(wrap(x + r * 6, 12.8) / 12.8 - 0.5) * 2; return [(w > 0.35 + z * 0.5 ? -0.24 : 0.07 + (1 - w) * 0.08) + vn(x, y, 14, 6, s) * 0.2] }
    case 'ribs': return [Math.cos(x / PX * Math.PI * 12) * 0.13 + (x % 11 === 0 && y % 9 === 4 ? 0.4 : 0) + vn(x, y, 4, 6, s) * 0.08]
    case 'cells': { const [a, , id] = cells(x, y, 7, s); return [a < 0.24 ? -0.2 : 0.06 + (id - 0.5) * 0.1] }
    case 'planks': { const r = Math.floor(y / 16), cut = Math.floor(hash(r, m.id, 5) * 4) * 16 + 8, g = Math.max(line(Math.min(y % 16, 16 - y % 16), 1.5), line(Math.abs(x - cut), 1.3)); return [(hash(r, x < cut ? 1 : 2, s) - 0.5) * 0.14 + vn(x, y, 4, 26, s) * 0.14 - g * 0.34 + (Math.hypot(Math.abs(x - cut) - 4, y % 16 - 8) < 1.3 ? -0.25 : 0)] }
    case 'bricks': { const h = m.key === 'adobe' ? 16 : 10.667, r = Math.floor(y / h), l = m.key === 'adobe' ? 32 : 21.333, u = x + (r % 2) * l / 2, c = Math.floor(wrap(u, PX) / l), e = Math.min(wrap(u, l), l - wrap(u, l), wrap(y, h), h - wrap(y, h)); return e < 1.2 ? [0.16, -0.12, 1, m.key === 'adobe' ? 0xb98d5c : 0xcfc0ab] : [(hash(c, r, s) - 0.5) * 0.22 + vn(x, y, 10, 14, s) * 0.12 - line(e - 1.2, 1.6) * 0.1, (hash(c, r, s + 1) - 0.5) * 0.12] }
    case 'blocks': { const r = Math.floor(y / 32), u = x + r * 32, e = Math.min(wrap(u, 64), 64 - wrap(u, 64), y % 32, 32 - y % 32); return [(hash(r, 0, s) - 0.5) * 0.1 + vn(x, y, 8, 8, s) * 0.1 - line(e, 2.2) * 0.3 + (e > 2 && e < 4 ? 0.07 : 0)] }
    case 'veins': { const v = Math.abs(vn(x, y, 3, 3, s) + vn(x, y, 7, 7, s + 1) * 0.4); return [vn(x, y, 3, 4, s + 2) * 0.05 - line(v, 0.045) * 0.13] }
    case 'scales': { const r = Math.floor(y / 16), u = wrap(x + (r % 2) * 8, 16) - 8, v = y % 16, d = Math.hypot(u, Math.max(0, v - 6)); return [(hash(Math.floor(wrap(x + (r % 2) * 8, 64) / 16), r, s) - 0.5) * 0.16 + (d > 8 ? -0.3 : v * 0.012 - 0.06) - (Math.abs(u) > 7 ? 0.16 : 0) + vn(x, y, 12, 6, s) * 0.07] }
    case 'thatch': return [vn(x, y, 24, 4, s) * 0.32 + vn(x, y, 11, 3, s + 1) * 0.16 - (y % 32 > 28 ? 0.18 : 0)]
    case 'panels': { const e = Math.min(x % 32, 32 - x % 32); return [vn(x, y, 5, 5, s) * 0.14 - line(e, 2) * 0.22 + (e > 2 && e < 4 ? 0.1 : 0), vn(x, y, 6, 3, s + 1) * 0.12] }
    case 'weave': return [((x >> 2) + (y >> 2)) % 2 ? 0.035 : -0.035, 0, 1].map((v, i) => i ? v : v + vn(x, y, 4, 4, s) * 0.07) as Ink
    case 'glass': { const e = Math.min(x, y, PX - 1 - x, up), sheen = (x + y) % 64; return e < 3.5 ? [-0.12 + (e < 1 ? -0.1 : 0.06), 0, 0.92] : [sheen > 18 && sheen < 25 ? 0.25 : 0.05, 0, sheen > 18 && sheen < 25 ? 0.34 : 0.2] }
    case 'lamp': { const e = Math.min(x, y, PX - 1 - x, up), c = Math.min(Math.abs(x - 31.5), Math.abs(y - 31.5)); return e < 5 || c < 2 ? [-0.6, 0, 0.5, 0x5a4a3a] : [0.12 - Math.hypot(x - 31.5, y - 31.5) * 0.004] }
    case 'paper': { const v = y % 10.67; return v < 1.2 ? [-0.22, 0.1, 0.8] : [0.03 + vn(x, y, 8, 16, s) * 0.05] }
    case 'azulejo': { const u = Math.abs(wrap(x, 32) - 15.5), v = Math.abs(wrap(y, 32) - 15.5), d = Math.hypot(u, v), a = Math.atan2(v, u), petal = d < 9 + Math.cos(a * 4) * 3.5 && d > 3.5, corner = Math.hypot(15.5 - u, 15.5 - v), ring = Math.abs(corner - 7) < 1.3 || corner < 2.6; return u > 14.8 || v > 14.8 ? [-0.12] : petal || ring ? [vn(x, y, 9, 9, s) * 0.2, 0, 1, m.second] : [vn(x, y, 5, 5, s) * 0.05] }
    case 'tuft': case 'reeds': {
      const tall = m.draw === 'reeds', n = tall ? 7 : 11
      for (let k = 0; k < n; k++) { const b = 8 + k * 48 / (n - 1), h = (tall ? 46 : 24) + hash(k, 1, s) * 16, t = up / h, c = b + (hash(k, 2, s) - 0.5) * 22 * t * t, w = (tall ? 1.9 : 2.5) * (1 - t * 0.8); if (t < 1 && Math.abs(x - c) < w) return tall && t > 0.72 ? [-0.05, 0.1, 1, m.key === 'reeds' ? 0x8b5e3a : undefined] : [t * 0.3 - 0.16 + (hash(k, 3, s) - 0.5) * 0.12] }
      return [0, 0, 0]
    }
    case 'flower': {
      for (const [cx, h] of [[20, 44], [44, 34], [33, 52]] as const) { const d = Math.hypot(x - cx, up - h), a = Math.atan2(up - h, x - cx); if (d < 2.6) return [0, 0, 1, 0xf6e6a0]; if (d < 6.2 + Math.cos(a * 5) * 2) return [0.08 - d * 0.02]; if (Math.abs(x - cx) < 1.3 && up < h) return [-0.05, 0, 1, 0x5c8f3e]; const l = Math.hypot((x - cx - 5) / 6, (up - 12) / 2.6); if (l < 1) return [0, 0, 1, 0x5c8f3e] }
      return [0, 0, 0]
    }
    case 'fern': {
      for (let k = 0; k < 5; k++) { const a = -1.1 + k * 0.55, h = 44 - Math.abs(k - 2) * 5; for (let t = 0; t < 1; t += 0.04) { const cx = 32 + Math.sin(a) * h * t * (0.6 + t * 0.4), cy = Math.cos(a * 0.8) * h * t * (1.25 - t * 0.35), w = 6.5 * Math.sin(Math.min(1, t * 1.25) * Math.PI) * 0.9; if (Math.abs(x - cx) < w && Math.abs(up - cy - Math.abs(x - cx) * 0.4) < 1.1) return [t * 0.25 - 0.08] } }
      return [0, 0, 0]
    }
    case 'twigs': {
      for (let k = 0; k < 7; k++) { const a = (k - 3) * 0.33 + (hash(k, 1, s) - 0.5) * 0.2, h = 26 + hash(k, 2, s) * 22, r = up / Math.cos(a), c = 32 + Math.tan(a) * up; if (r < h && Math.abs(x - c) < 1.4) return [vn(x, y, 9, 9, s) * 0.3]; const b = 12 + hash(k, 3, s) * 10, c2 = 32 + Math.tan(a) * b + (up - b) * (k % 2 ? 0.9 : -0.9); if (up > b && up < b + 12 && Math.abs(x - c2) < 1.2) return [0.05] }
      return [0, 0, 0]
    }
  }
  return [0]
}
/** Paints one picture. Rows go from the top of the block to the bottom. */
export function paint(m: Material, side: boolean): Uint8Array {
  const out = new Uint8Array(PX * PX * 4), grassy = m.draw === 'grass'
  const wild = m.group === 'ground' || m.group === 'green' || m.key === 'rock' || m.key === 'basalt' || m.key === 'redrock' || m.key === 'limestone', cut = m.group === 'plant'
  for (let y = 0; y < PX; y++) for (let x = 0; x < PX; x++) {
    let i: Ink
    if (!side && m.side === 'rings') i = ink({ ...m, draw: 'rings', color: 0xc49a68 }, x, y, false)
    else // Grass covers the whole side and gets darker and browner towards the ground.
    if (side && grassy) { i = [vn(x, y, 19, 4, m.id) * 0.22 + vn(x, y, 6, 3, m.id + 1) * 0.12 - (y / PX) ** 1.4 * 0.2, (y / PX) * 0.14] }
    else i = ink(m, x, y, side)
    let l = i[0]; const warm = i[1] ?? 0, alpha = i[2] ?? 1, c = i[3] ?? (!side && m.side === 'rings' ? 0xc49a68 : m.color)
    if (!cut) {
      // Brush strokes over everything, and an edge worn by use.
      l += vn(x + y * 0.25, y, 3, 17, m.id + 300) * 0.05
      const e = Math.min(x, PX - 1 - x, y, PX - 1 - y) + vn(x, y, 11, 11, m.id + 301) * 1.6, k = wild ? 0.45 : 1
      if (e < 1.1) l -= 0.13 * k; else if (e < 2.6) l += 0.07 * k
    }
    const o = (y * PX + x) * 4, f = 1 + l * 1.15
    out[o] = Math.max(0, Math.min(255, (c >> 16) * (f + warm * 0.35))); out[o + 1] = Math.max(0, Math.min(255, (c >> 8 & 255) * (f + warm * 0.1))); out[o + 2] = Math.max(0, Math.min(255, (c & 255) * (f - warm * 0.35))); out[o + 3] = alpha * 255
  }
  if (cut) bleed(out, m.color)
  return out
}
/** Empty pixels take the colour of the plant, so that small versions have no dark border. */
function bleed(p: Uint8Array, c: number) { for (let o = 0; o < p.length; o += 4) if (!p[o + 3]) { p[o] = c >> 16; p[o + 1] = c >> 8 & 255; p[o + 2] = c & 255 } }
export function blockTextures(sharp: number): DataArrayTexture {
  const n = MATERIALS.length * 2, size = PX * PX * 4, data = new Uint8Array(size * n)
  MATERIALS.forEach((m, i) => { data.set(paint(m, false), i * 2 * size); data.set(paint(m, true), (i * 2 + 1) * size) })
  const t = new DataArrayTexture(data, PX, PX, n)
  t.format = RGBAFormat; t.colorSpace = SRGBColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = sharp; t.needsUpdate = true
  return t
}
