import { GH, GW, H, SEA, W, latOf, wrapX, xOf, zOf } from './geo.ts'
import { hash, noise } from './noise.ts'
import { M } from './blocks.ts'

/** One column of the world. `y` is the highest ground block, `w` the highest water block or 0. */
export type Column = { y: number; w: number; top: number; under: number; rock: number; cls: number; lat: number; snow: boolean; tree: number; kind: Tree; wet: number; coast: number }
export type Tree = '' | 'jungle' | 'oak' | 'spruce' | 'frosted' | 'palm' | 'acacia' | 'cactus' | 'blossom' | 'birch' | 'araucaria' | 'autumn' | 'shrub' | 'cypress'
export const newColumn = (): Column => ({ y: 0, w: 0, top: 0, under: 0, rock: 0, cls: 0, lat: 0, snow: false, tree: 0, kind: '', wet: 0, coast: 1 })

export async function gunzip(bytes: Uint8Array): Promise<Uint8Array> {
  return new Uint8Array(await new Response(new Blob([bytes as Uint8Array<ArrayBuffer>]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
}
type River = [rank: number, line: number[]]
const smooth = (t: number) => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t)
const BIN = 64

export class Earth {
  readonly h = new Int16Array(GW * GH); readonly cls: Uint8Array; readonly mix: Uint8Array; readonly rough: Uint8Array; readonly id = new Uint16Array(GW * GH); readonly levels: number[] = []
  private readonly rivers = new Map<number, number[]>()
  constructor(data: Uint8Array, rivers: River[]) {
    const n = GW * GH, lo = data.subarray(0, n), hi = data.subarray(n, 2 * n), h = this.h
    for (let c = 0; c < n; c++) {
      const x = c % GW, l = x ? h[c - 1]! : 0, u = c >= GW ? h[c - GW]! : 0, d = x && c >= GW ? h[c - GW - 1]! : 0
      const z = lo[c]! | hi[c]! << 8, v = z & 1 ? -(z + 1) / 2 : z / 2
      h[c] = Math.max(Math.min(l, u), Math.min(Math.max(l, u), l + u - d)) + v
      this.id[c] = data[5 * n + c]! | data[6 * n + c]! << 8
    }
    this.cls = data.slice(2 * n, 3 * n); this.mix = data.slice(3 * n, 4 * n); this.rough = data.slice(4 * n, 5 * n)
    const t = data.subarray(7 * n), k = t[0]! | t[1]! << 8; for (let i = 0; i < k; i++) this.levels.push(t[2 + i * 2]! | t[3 + i * 2]! << 8)
    for (const [rank, line] of rivers) {
      const wide = rank < 3 ? 2.1 : rank < 6 ? 1.5 : 1.05
      let a = line[0]!, b = line[1]!
      for (let i = 2; i < line.length; i += 2) {
        const c = a + line[i]!, d = b + line[i + 1]!, x0 = (a / 36000 + 0.5) * W, x1 = (c / 36000 + 0.5) * W, z0 = zOf(b / 100), z1 = zOf(d / 100); a = c; b = d
        for (let p = Math.floor((Math.min(x0, x1) - 10) / BIN); p <= (Math.max(x0, x1) + 10) / BIN; p++) for (let q = Math.floor((Math.min(z0, z1) - 10) / BIN); q <= (Math.max(z0, z1) + 10) / BIN; q++) {
          const at = ((p + W / BIN) % (W / BIN)) + q * 4096, list = this.rivers.get(at) ?? []; list.push(x0, z0, x1, z1, wide); this.rivers.set(at, list)
        }
      }
    }
  }
  /** Position in the data grid. */
  private gx(x: number) { return wrapX(x) / W * GW - 0.5 }
  private gy(z: number) { return (90 - latOf(z)) * 10 - 0.5 }
  private at(i: number, j: number) { return (j < 0 ? 0 : j >= GH ? GH - 1 : j) * GW + (i < 0 ? i + GW : i >= GW ? i - GW : i) }
  /** Height above the sea in blocks, interpolated with a smooth curve. */
  private height(gx: number, gy: number): number {
    const i = Math.floor(gx), j = Math.floor(gy), u = gx - i, v = gy - j, h = this.h
    const a0 = -0.5 * u + u * u - 0.5 * u * u * u, a1 = 1 - 2.5 * u * u + 1.5 * u * u * u, a2 = 0.5 * u + 2 * u * u - 1.5 * u * u * u, a3 = -0.5 * u * u + 0.5 * u * u * u
    let s = 0
    for (let k = -1; k < 3; k++) {
      const r = h[this.at(i - 1, j + k)]! * a0 + h[this.at(i, j + k)]! * a1 + h[this.at(i + 1, j + k)]! * a2 + h[this.at(i + 2, j + k)]! * a3
      s += r * (k === -1 ? -0.5 * v + v * v - 0.5 * v * v * v : k === 0 ? 1 - 2.5 * v * v + 1.5 * v * v * v : k === 1 ? 0.5 * v + 2 * v * v - 1.5 * v * v * v : -0.5 * v * v + 0.5 * v * v * v)
    }
    return s / 4
  }
  private riverLevel = 0
  /** Distance to the nearest river bank, below 0 inside the river. Sets `riverLevel`. */
  private river(x: number, z: number): number {
    const list = this.rivers.get(Math.floor(wrapX(x) / BIN) + Math.floor(z / BIN) * 4096); if (!list) return 99
    const mx = x + noise(x, z, 32, 71) * 5 + noise(x, z, 16, 72) * 2, mz = z + noise(x, z, 32, 73) * 5 + noise(x, z, 16, 74) * 2
    let best = 99, bx = 0, bz = 0
    for (let k = 0; k < list.length; k += 5) {
      let ax = list[k]!; const az = list[k + 1]!, dx = list[k + 2]! - ax, dz = list[k + 3]! - az; if (mx - ax > W / 2) ax += W; else if (ax - mx > W / 2) ax -= W
      const t = Math.max(0, Math.min(1, ((mx - ax) * dx + (mz - az) * dz) / (dx * dx + dz * dz || 1))), px = ax + dx * t, pz = az + dz * t, d = Math.hypot(mx - px, mz - pz) - list[k + 4]!
      if (d < best) { best = d; bx = px; bz = pz }
    }
    if (best < 7) this.riverLevel = Math.max(1, Math.round(this.height(this.gx(bx), this.gy(bz)) - 0.6))
    return best
  }
  /** Real climate class (1 to 30, Köppen-Geiger) at a place. */
  climate(x: number, z: number) { return this.cls[this.at(Math.round(this.gx(x)), Math.round(this.gy(z)))]! }

  column(x: number, z: number, c: Column): Column {
    x = wrapX(x)
    if (z < 40 || z >= H - 40) { c.y = 118; c.w = 0; c.top = c.under = c.rock = M.ice!; c.cls = 30; c.lat = latOf(z); c.snow = true; c.tree = 0; c.kind = ''; c.wet = 0; c.coast = 1; return c }
    // Real data, read at a slightly shaken position so that the 10 km cells do not show.
    const n16 = noise(x, z, 16, 1), n8 = noise(x, z, 8, 2), wx = x + n16 * 2.2 + n8 * 0.9, wz = z + noise(x, z, 16, 3) * 2.2 + noise(x, z, 8, 4) * 0.9
    const gx = this.gx(wx), gy = this.gy(wz), i = Math.floor(gx), j = Math.floor(gy), u = gx - i, v = gy - j
    const p = this.at(i, j), q = this.at(i + 1, j), r = this.at(i, j + 1), s = this.at(i + 1, j + 1), mp = this.mix[p]!, mq = this.mix[q]!, mr = this.mix[r]!, ms = this.mix[s]!
    const f0 = (1 - u) * (1 - v), f1 = u * (1 - v), f2 = (1 - u) * v, f3 = u * v
    const land = ((mp & 15) * f0 + (mq & 15) * f1 + (mr & 15) * f2 + (ms & 15) * f3) / 15, lake = ((mp >> 4) * f0 + (mq >> 4) * f1 + (mr >> 4) * f2 + (ms >> 4) * f3) / 15
    const rough = this.rough[p]! * f0 + this.rough[q]! * f1 + this.rough[r]! * f2 + this.rough[s]! * f3
    const uu = u + n8 * 0.35 + n16 * 0.3, vv = v + noise(x, z, 8, 9) * 0.5, near = uu < 0.5 ? (vv < 0.5 ? p : r) : vv < 0.5 ? q : s
    const cls = this.cls[near]!, lat = latOf(z), al = Math.abs(lat), base = this.height(gx, gy)
    c.cls = cls; c.lat = lat; c.snow = false; c.tree = 0; c.kind = ''; c.wet = 0; c.w = 0; c.coast = land
    const n64 = noise(x, z, 64, 5), n32 = noise(x, z, 32, 6)
    if (land < 0.5) {
      const d = Math.min(-1.2, base * smooth((0.5 - land) * 3 + 0.15)) + (n32 * 1.4 + n8 * 0.5) * Math.min(1, -base / 12), y = Math.min(-1, Math.round(d))
      c.y = SEA + y; c.w = SEA; c.rock = M.basalt!
      c.top = y > -9 ? (al < 58 ? M.sand! : M.gravel!) : n16 > 0.35 ? M.gravel! : M.sand!; c.under = c.top
      // Sea ice near the poles, with open water between the plates.
      if (al > 74 + n64 * 4 && n16 + n8 * 0.5 < 0.55) { c.snow = true }
      return c
    }
    const inland = smooth((land - 0.5) * 3.2), amp = rough * 0.75
    // Invented detail: sharp ridges where the real land is rough, low hills where it is flat.
    const ridge = (1 - Math.abs(noise(x, z, 64, 7))) * 0.9 + (1 - Math.abs(n32)) * 0.6 + n16 * 0.3 + n8 * 0.15 - 1.05
    const sandy = cls === 4 || (cls === 5 && rough < 3), dune = sandy && rough < 5 ? (1 - Math.abs(noise(x + n64 * 14, z * 0.5 + n32 * 6, 16, 8))) * 3.2 - 1.2 : 0
    let h = Math.max(1, base) + (ridge * amp + n64 * 1.1 + n32 * 0.7 + n16 * 0.3 + dune) * inland
    h = Math.max(1, h)
    // Lakes keep one level.
    let id = 0
    if (lake > 0.02) {
      id = this.id[near]! || this.id[p]! || this.id[q]! || this.id[r]! || this.id[s]!; const level = this.levels[id]!
      if (lake + n8 * 0.05 > 0.5) { const deep = Math.round(1 + (lake - 0.45) * 14 + n16); c.w = SEA + Math.max(0, level - 1); c.y = c.w - Math.max(1, deep); c.top = c.under = al < 50 ? M.sand! : M.gravel!; c.rock = M.rock!; if (al > 66) c.snow = true; return c }
      h = Math.max(level, level + (h - level) * smooth(1 - lake * 2))
    }
    const bank = this.river(x, z)
    let wet = 0
    if (bank < 7) {
      const w = this.riverLevel; wet = 1 - bank / 7
      if (bank < 0) { c.w = SEA + Math.max(0, w - 1); c.y = c.w - (bank < -1 ? 3 : 2); c.top = c.under = cls < 4 ? M.sand! : M.gravel!; c.rock = M.rock!; if (al > 68 || cls === 30) c.snow = true; return c }
      h = Math.max(w, w + (h - w) * smooth(bank / 7))
    }
    const y = Math.round(h); c.y = Math.min(238, SEA + y); c.wet = wet
    this.cover(c, x, z, y, rough, al, land, n64, n32, n16, n8)
    return c
  }
  /** Ground, trees and snow from the real climate class, height and latitude. */
  private cover(c: Column, x: number, z: number, y: number, rough: number, al: number, land: number, n64: number, n32: number, n16: number, n8: number) {
    const k = c.cls, lon = (wrapX(x) / W - 0.5) * 360, grove = smooth(0.5 + n64 * 0.9 + n32 * 0.5), patch = n16 + n8 * 0.6
    let top = M.meadow!, under = M.soil!, rock = M.rock!, tree = 0, kind: Tree = 'oak'
    const australia = c.lat < -10 && lon > 112 && lon < 154, japan = lon > 129 && lon < 146 && c.lat > 30 && c.lat < 46, southBrazil = c.lat < -22 && c.lat > -31 && lon > -56 && lon < -44, med = k >= 8 && k <= 10
    if (k <= 2) { top = M.jungle!; under = M.laterite!; tree = 0.34 + grove * 0.3; kind = hash(x >> 2, z >> 2, 31) < 0.12 ? 'palm' : 'jungle' }
    else if (k === 3) { top = patch > 0.45 ? M.meadow! : M.savanna!; under = M.laterite!; tree = 0.03 + 0.2 * smooth(grove * 2 - 0.9); kind = hash(x >> 2, z >> 2, 32) < 0.65 ? 'acacia' : 'oak' }
    else if (k === 4) { top = australia ? M.redsand! : M.sand!; under = top; rock = M.redrock!; tree = lon < -60 ? 0.018 : 0.002; kind = lon < -30 ? 'cactus' : 'shrub'; if (rough > 6 && patch > 0.1) { top = M.redrock!; under = top } if (c.wet > 0.35) { top = M.savanna!; tree = 0.3; kind = 'palm' } }
    else if (k === 5) { top = patch > 0.2 ? M.gravel! : M.steppe!; under = M.gravel!; rock = M.redrock!; tree = 0.006; kind = 'shrub' }
    else if (k === 6) { top = patch > 0.5 ? (australia ? M.redsand! : M.sand!) : M.savanna!; under = M.laterite!; tree = 0.035; kind = hash(x >> 2, z >> 2, 33) < 0.5 ? 'acacia' : 'shrub' }
    else if (k === 7) { top = M.steppe!; tree = 0.006 + 0.05 * smooth(grove * 2 - 1.2); kind = hash(x >> 2, z >> 2, 34) < 0.5 ? 'shrub' : 'oak' }
    else if (med) { top = patch > 0.3 ? M.steppe! : M.meadow!; rock = M.limestone!; tree = 0.05 + 0.1 * grove; const r = hash(x >> 2, z >> 2, 35); kind = r < 0.3 ? 'cypress' : r < 0.6 ? 'shrub' : 'oak' }
    else if (k <= 16) { tree = 0.05 + 0.32 * smooth(grove * 1.8 - 0.6); const r = hash(x >> 2, z >> 2, 36); if (southBrazil && r < 0.55) kind = 'araucaria'; else if (japan) kind = r < 0.35 ? 'blossom' : r < 0.6 ? 'spruce' : 'oak'; else if (k === 14 && al < 32 && r < 0.2) kind = 'palm'; else if (k >= 15 && al > 40 && r < 0.3) kind = 'spruce'; else if (r > 0.85) kind = 'birch' }
    else if (k === 17 || k === 18 || k === 21 || k === 22 || k === 25 || k === 26) { top = grove > 0.55 ? M.needles! : M.meadow!; tree = 0.08 + 0.34 * smooth(grove * 1.8 - 0.5); const r = hash(x >> 2, z >> 2, 37); kind = r < 0.45 ? 'spruce' : r < 0.68 ? 'birch' : r < 0.78 ? 'autumn' : 'oak' }
    else if (k <= 28) { top = M.needles!; tree = 0.18 + 0.36 * smooth(grove * 1.6 - 0.3); const cold = k === 20 || k === 24 || k === 28 || al > 66 + noise(x, z, 256, 10) * 4 + n32 * 1.2; kind = hash(x >> 2, z >> 2, 38) < 0.12 ? 'birch' : 'spruce'; if (cold) { c.snow = true; kind = 'frosted' } }
    else if (k === 29) { top = al < 56 ? (patch > 0.25 ? M.gravel! : M.moss!) : patch > 0.6 ? M.gravel! : M.moss!; under = M.gravel!; tree = al < 56 ? 0.004 : 0.012; kind = 'shrub'; if (al > 68 + n64 * 6 || (al > 60 && patch < -0.55)) c.snow = true }
    else { top = M.snow!; under = M.snow!; rock = M.ice!; c.snow = true }
    // Steep and high land shows rock. The snow line falls towards the poles.
    const line = 100 - Math.max(0, al - 12) * 1.75 + n32 * 5 + n8 * 2.5
    if (y > 24 && rough + n16 * 2.5 > 7.5 && k > 3) { top = patch > 0.1 ? rock : top; if (top === rock) under = rock; tree *= 0.55 }
    if (y > line - 16 && y > 30) { tree *= 0.25; if (patch > -0.2 && k !== 30) { top = rock; under = rock } }
    if (y > line && y > 26) { c.snow = true; tree = 0 }
    // Beach.
    if (y <= 2 && land < 0.66 && k !== 30) { top = al < 58 && patch < 0.75 ? M.sand! : M.gravel!; under = top; tree = al < 27 && k < 16 ? 0.05 : 0; kind = 'palm'; if (al > 66) c.snow = true }
    c.top = top; c.under = under; c.rock = rock; c.tree = tree; c.kind = kind
  }
}
export { xOf, zOf }
