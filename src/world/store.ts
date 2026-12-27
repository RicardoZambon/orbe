import { solid, boxesOf, isWater, opaque, lightOf, type Box } from './blocks.ts'
import { CS, SECTIONS, SV, chunkKey, type ChunkData, type Section } from './gen.ts'
import { H, TOP, W, wrapX } from './geo.ts'

export type Chunk = { cx: number; cz: number; sections: Section[]; /** Lowest free height above all opaque blocks, for sky light. */ top: Uint8Array; /** Below this height no block can be seen. */ low: number }
export type Edit = [x: number, y: number, z: number, b: number]
const CX = W / CS
/** The loaded part of the world and all changes of the player. It knows nothing about drawing or saving. */
export class World {
  readonly chunks = new Map<number, Chunk>()
  /** Changes for each chunk: place inside the chunk to block. They stay when a chunk is unloaded. */
  readonly edits = new Map<number, Map<number, number>>()
  readonly lamps = new Map<number, Set<number>>()
  /** Blocks of the untouched land under each change. */
  private readonly first = new Map<number, Map<number, number>>()
  /** Chunks changed while they were not loaded. Their neighbours may show an old picture. */
  private readonly late = new Set<number>()
  onDirty: (cx: number, cz: number, s: number) => void = () => {}
  onEdit: (key: number) => void = () => {}

  add(d: ChunkData): Chunk {
    const key = chunkKey(d.cx, d.cz), c: Chunk = { cx: d.cx, cz: d.cz, sections: d.sections, top: new Uint8Array(CS * CS), low: d.low }, e = this.edits.get(key)
    const f = new Map<number, number>(); this.first.set(key, f)
    if (e) for (const [at, b] of e) { f.set(at, read(c, at)); write(c, at, b); c.low = Math.min(c.low, (at >> 10) - 1) }
    for (let i = 0; i < CS * CS; i++) retop(c, i)
    this.chunks.set(key, c); this.findLamps(key)
    if (this.late.delete(key)) for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) for (let s = 0; s < SECTIONS; s++) this.onDirty((c.cx + i + CX) % CX, c.cz + j, s)
    return c
  }
  drop(key: number) { this.chunks.delete(key); this.first.delete(key) }
  private findLamps(key: number) { const s = new Set<number>(); for (const [at, b] of this.edits.get(key) ?? []) if (lightOf(b)) s.add(at); if (s.size) this.lamps.set(key, s); else this.lamps.delete(key) }
  chunkAt(x: number, z: number) { return this.chunks.get(chunkKey(wrapX(x) >> 5, z >> 5)) }
  loaded(x: number, z: number) { return this.chunkAt(x, z) !== undefined }
  get(x: number, y: number, z: number): number {
    if (y < 0 || y >= TOP) return 0
    x = wrapX(x); const c = this.chunks.get((z >> 5) * 512 + (x >> 5)); if (!c) return 0
    const s = c.sections[y >> 5]!; return typeof s === 'number' ? s : s[(x & 31) + (z & 31) * 32 + (y & 31) * 1024]!
  }
  /** Changes one block. Returns the old block, or -1 when nothing changed. */
  set(x: number, y: number, z: number, b: number): number {
    x = wrapX(x); if (y < 1 || y >= TOP || z < 0 || z >= H || !(b >= 0 && b < 16384)) return -1
    const cx = x >> 5, cz = z >> 5, key = chunkKey(cx, cz), c = this.chunks.get(key), i = x & 31, k = z & 31, at = i + k * 32 + y * 1024
    if (!c) return -1
    const old = this.get(x, y, z); if (old === b) return -1
    const was = c.top[i + k * 32]!
    write(c, at, b); retop(c, i + k * 32); c.low = Math.min(c.low, y - 1)
    let e = this.edits.get(key); if (!e) this.edits.set(key, e = new Map()); if (!e.has(at)) this.first.get(key)?.set(at, old); e.set(at, b)
    if (lightOf(old) || lightOf(b)) this.findLamps(key)
    this.touch(cx, cz, y, i, k)
    // A new roof, or a hole in one, changes the light of everything below.
    const now = c.top[i + k * 32]!; if (now !== was) for (let h = Math.max(was, now) >> 5; h >= Math.min(was, now) - 14 >> 5 && h >= 0; h--) if (h !== y >> 5 && h < SECTIONS) this.touch(cx, cz, h * 32 + 16, i, k)
    this.onEdit(key)
    return old
  }
  /** Changes a block even where the land is not loaded. Undo needs this. */
  put(x: number, y: number, z: number, b: number) {
    if (this.loaded(x, z)) { this.set(x, y, z, b); return }
    x = wrapX(x); if (y < 1 || y >= TOP || z < 0 || z >= H) return
    const key = chunkKey(x >> 5, z >> 5); let e = this.edits.get(key); if (!e) this.edits.set(key, e = new Map()); e.set((x & 31) + (z & 31) * 32 + y * 1024, b); this.findLamps(key); this.late.add(key); this.onEdit(key)
  }
  /** Marks every section whose picture can change: also the neighbours of a block on a border. */
  private touch(cx: number, cz: number, y: number, i: number, k: number) {
    const xs = i === 0 ? [0, -1] : i === 31 ? [0, 1] : [0], zs = k === 0 ? [0, -1] : k === 31 ? [0, 1] : [0], s = y >> 5, r = y & 31, ss = r === 0 && s ? [s, s - 1] : r === 31 && s < SECTIONS - 1 ? [s, s + 1] : [s]
    for (const a of xs) for (const b of zs) for (const h of ss) this.onDirty((cx + a + CX) % CX, cz + b, h)
  }
  /** Loads saved changes into the world. Chunks in view are updated. */
  restore(key: number, pairs: ArrayLike<number>) {
    const e = this.edits.get(key) ?? new Map<number, number>(), c = this.chunks.get(key); this.edits.set(key, e)
    for (let n = 0; n + 1 < pairs.length; n += 2) { const at = pairs[n]!, b = pairs[n + 1]!; if (at < 1024 || at >= TOP * 1024 || b < 0 || b > 65535) continue; if (c && !e.has(at)) this.first.get(key)?.set(at, read(c, at)); e.set(at, b); if (c) { write(c, at, b); retop(c, at & 1023); c.low = Math.min(c.low, (at >> 10) - 1); this.touch(c.cx, c.cz, at >> 10, at & 31, (at >> 5) & 31) } }
    this.findLamps(key)
  }
  /** Is this place different from the untouched land? */
  edited(x: number, y: number, z: number) { x = wrapX(x); const key = chunkKey(x >> 5, z >> 5), at = (x & 31) + (z & 31) * 32 + y * 1024, b = this.edits.get(key)?.get(at); return b !== undefined && b !== this.first.get(key)?.get(at) }
  pairs(key: number): number[] { return [...this.edits.get(key) ?? []].flat() }

  /** One section with one block of its neighbours on each side, for the mesh. */
  padded(cx: number, cz: number, s: number): Padded | null {
    for (let dz = -1; dz < 2; dz++) for (let dx = -1; dx < 2; dx++) if (cz + dz >= 0 && cz + dz < H / CS && !this.chunks.has(chunkKey((cx + dx + CX) % CX, cz + dz))) return null
    const P = CS + 2, out = new Uint16Array(P * P * P), tops = new Uint8Array(P * P)
    for (let dz = -1; dz < 2; dz++) for (let dx = -1; dx < 2; dx++) {
      const c = this.chunks.get(chunkKey((cx + dx + CX) % CX, cz + dz))
      const x0 = dx < 0 ? 31 : 0, x1 = dx > 0 ? 1 : 32, z0 = dz < 0 ? 31 : 0, z1 = dz > 0 ? 1 : 32
      if (c) for (let k = z0; k < z1; k++) for (let i = x0; i < x1; i++) tops[i + 1 + dx * 32 + (k + 1 + dz * 32) * P] = c.top[i + k * 32]!
      for (let y = -1; y <= CS; y++) {
        const h = s * CS + y, sec = h < 0 ? 1 : h >= TOP || !c ? 0 : c.sections[h >> 5]!; if (sec === 0) continue
        const base = (h & 31) * 1024, row = (y + 1) * P * P + 1 + dx * 32
        for (let k = z0; k < z1; k++) { const o = row + (k + 1 + dz * 32) * P; if (typeof sec === 'number') out.fill(sec, o + x0, o + x1); else for (let i = x0; i < x1; i++) out[o + i] = sec[i + k * 32 + base]! }
      }
    }
    // Water that goes on below this section. Its colour depends on the depth.
    const deep = new Uint8Array(P * P), own = this.chunks.get(chunkKey(cx, cz)), y0 = s * CS - 2
    if (own && y0 > 0) for (let k = 0; k < CS; k++) for (let i = 0; i < CS; i++) { const q = i + 1 + (k + 1) * P; if (isWater(out[q]!)) while (deep[q]! < 6 && y0 - deep[q]! >= 0 && isWater(read(own, i + k * 32 + (y0 - deep[q]!) * 1024))) deep[q]!++ }
    return { blocks: out, tops, deep }
  }

  // --- Touching ---
  /** Is there anything solid inside this box? Unloaded land counts as solid only below `floor`. */
  hits(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): boolean {
    for (let y = Math.max(0, Math.floor(y0)); y < y1; y++) for (let z = Math.floor(z0); z < z1; z++) for (let x = Math.floor(x0); x < x1; x++) {
      const b = this.get(x, y, z); if (!solid(b)) continue
      if (opaque(b)) return true
      for (const q of boxesOf(b)) if (x + q[0] / 16 < x1 && x + q[3] / 16 > x0 && y + q[1] / 16 < y1 && y + q[4] / 16 > y0 && z + q[2] / 16 < z1 && z + q[5] / 16 > z0) return true
    }
    return y0 < 0
  }
  /** First block on a ray, with the side that was hit. */
  ray(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, far: number, water = false): Hit | null {
    let x = Math.floor(ox), y = Math.floor(oy), z = Math.floor(oz)
    const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1, tx = Math.abs(1 / dx), ty = Math.abs(1 / dy), tz = Math.abs(1 / dz)
    let ax = dx ? (dx > 0 ? x + 1 - ox : ox - x) * tx : Infinity, ay = dy ? (dy > 0 ? y + 1 - oy : oy - y) * ty : Infinity, az = dz ? (dz > 0 ? z + 1 - oz : oz - z) * tz : Infinity, t = 0
    while (t <= far) {
      const b = this.get(x, y, z)
      if (b && (water || !isWater(b))) {
        let best: Hit | null = null
        for (const q of boxesOf(b)) { const h = slab(q, ox - x, oy - y, oz - z, dx, dy, dz); if (h && h.t <= far && (!best || h.t < best.t)) best = { x, y, z, b, t: h.t, nx: h.n[0], ny: h.n[1], nz: h.n[2], fy: oy + dy * h.t - y } }
        if (best) return best
      }
      if (ax < ay && ax < az) { x += sx; t = ax; ax += tx } else if (ay < az) { y += sy; t = ay; ay += ty } else { z += sz; t = az; az += tz }
    }
    return null
  }
}
/** `deep` counts the water blocks that go on below the lowest row. */
export type Padded = { blocks: Uint16Array; tops: Uint8Array; deep: Uint8Array }
export type Hit = { x: number; y: number; z: number; b: number; t: number; nx: number; ny: number; nz: number; /** Height of the hit inside the block, 0 to 1. */ fy: number }
function slab(q: Box, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number): { t: number; n: [number, number, number] } | null {
  let lo = -Infinity, hi = Infinity, axis = 0
  for (let a = 0; a < 3; a++) {
    const o = a === 0 ? ox : a === 1 ? oy : oz, d = a === 0 ? dx : a === 1 ? dy : dz, p = q[a]! / 16, r = q[a + 3]! / 16
    if (Math.abs(d) < 1e-9) { if (o < p || o > r) return null; continue }
    const u = Math.min((p - o) / d, (r - o) / d), v = Math.max((p - o) / d, (r - o) / d); if (u > lo) { lo = u; axis = a } hi = Math.min(hi, v)
  }
  if (lo > hi || hi < 0) return null
  return { t: Math.max(0, lo), n: [axis === 0 ? -Math.sign(dx) : 0, axis === 1 ? -Math.sign(dy) : 0, axis === 2 ? -Math.sign(dz) : 0] }
}
function read(c: Chunk, at: number): number { const s = c.sections[at >> 15]!; return typeof s === 'number' ? s : s[at & 32767]! }
function write(c: Chunk, at: number, b: number) {
  const s = at >> 15, sec = c.sections[s]!
  if (typeof sec === 'number') { if (sec === b) return; const n = new Uint16Array(SV); n.fill(sec); n[at & 32767] = b; c.sections[s] = n } else sec[at & 32767] = b
}
function retop(c: Chunk, i: number) {
  for (let s = SECTIONS - 1; s >= 0; s--) {
    const sec = c.sections[s]!
    if (typeof sec === 'number') { if (shades(sec)) { c.top[i] = Math.min(255, s * 32 + 32); return } continue }
    for (let y = 31; y >= 0; y--) if (shades(sec[i + y * 1024]!)) { c.top[i] = Math.min(255, s * 32 + y + 1); return }
  }
  c.top[i] = 0
}
/** Leaves let the sky light pass. */
const shades = (b: number) => b !== 0 && solid(b) && !((b & 127) >= 24 && (b & 127) <= 34) && (b & 127) !== 59 && (b & 127) !== 60 && (b & 127) !== 61 && (b & 0x780) !== 4 << 7 && (b & 0x780) !== 6 << 7 && (b & 0x780) !== 5 << 7
