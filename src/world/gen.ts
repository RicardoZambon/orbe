import { M, Shape, WATER, block } from './blocks.ts'
import { Earth, newColumn, type Column, type Tree } from './earth.ts'
import { SEA, TOP, wrapX } from './geo.ts'
import { hash, noise } from './noise.ts'

export const CS = 32, SECTIONS = TOP / CS, SV = CS * CS * CS
/** 32 blocks of height. A single number means that every block is the same. */
export type Section = Uint16Array | number
export const chunkKey = (cx: number, cz: number) => cz * 512 + cx
const plant = (m: number) => block(m, Shape.plant)

type Put = (x: number, y: number, z: number, b: number, force?: boolean) => void
/** Height above the ground and shape of each tree. All sizes come from the hash of the place. */
export function growTree(kind: Tree, x: number, y: number, z: number, put: Put) {
  const r = (n: number) => hash(wrapX(x), z, 100 + n), log = (h: number, m: number) => { for (let k = 1; k <= h; k++) put(x, y + k, z, m, true) }
  const ball = (cx: number, cy: number, cz: number, w: number, h: number, m: number) => {
    const n = Math.ceil(w), v = Math.ceil(h)
    for (let j = -v; j <= v; j++) for (let k = -n; k <= n; k++) for (let i = -n; i <= n; i++) { const d = (i * i + k * k) / (w * w) + j * j / (h * h); if (d < 1 - 0.28 * hash(wrapX(cx + i), cz + k * 7 + j * 31, 60)) put(cx + i, cy + j, cz + k, m) }
  }
  const lean = (h: number, m: number, dx: number, dz: number, bend: number): [number, number] => { let px = x, pz = z; for (let k = 1; k <= h; k++) { px = x + Math.round(dx * (k / h) ** 2 * bend); pz = z + Math.round(dz * (k / h) ** 2 * bend); put(px, y + k, pz, m, true) } return [px, pz] }
  switch (kind) {
    case 'jungle': { const h = 7 + Math.floor(r(1) * 8), big = h > 11; log(h, M.trunk!); if (big) for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) put(x + i!, y + 1, z + j!, block(M.trunk!, Shape.slope, i === 1 ? 3 : i === -1 ? 1 : j === 1 ? 0 : 2)); ball(x, y + h, z, big ? 4.3 : 3, big ? 2 : 1.8, M.canopy!); if (big) ball(x + (r(2) < 0.5 ? 2 : -2), y + h - 3, z + (r(3) < 0.5 ? 1 : -1), 2.1, 1.2, M.canopy!); break }
    case 'oak': case 'autumn': case 'blossom': { const h = 4 + Math.floor(r(1) * 3), m = kind === 'oak' ? M.leaves! : kind === 'autumn' ? M.autumn! : M.blossom!; log(h, M.trunk!); ball(x, y + h + 1, z, 2.6 + r(2) * 0.8, 2.1 + r(3) * 0.5, m); break }
    case 'birch': { const h = 5 + Math.floor(r(1) * 3); log(h, M.birch!); ball(x, y + h, z, 2, 2.6, M.leaves!); break }
    case 'spruce': case 'frosted': {
      const h = 7 + Math.floor(r(1) * 6), m = kind === 'spruce' ? M.spruce! : M.frosted!; log(h - 1, M.pine!)
      for (let k = 2; k <= h + 1; k++) { const w = k > h ? 0 : ((h - k) % 3) * 0.7 + (h - k) * 0.24 + 0.6; for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) if (i * i + j * j <= w * w + 0.3) put(x + i, y + k, z + j, m) }
      break
    }
    case 'palm': {
      const h = 5 + Math.floor(r(1) * 4), a = r(2) * 6.28, [px, pz] = lean(h, M.palm!, Math.cos(a), Math.sin(a), 2.2)
      put(px, y + h + 1, pz, M.frond!)
      for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) { const d = i && j ? 2 : 3; for (let k = 1; k <= d; k++) put(px + i! * k, y + h + (k < d ? 1 : 0), pz + j! * k, block(M.frond!, k < d ? Shape.slab : Shape.slab, k < d ? 0 : 4)) }
      break
    }
    case 'acacia': { const h = 4 + Math.floor(r(1) * 2), a = r(2) * 6.28, [px, pz] = lean(h, M.trunk!, Math.cos(a), Math.sin(a), 2); for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { const d = i * i + j * j; if (d < 11) put(px + i, y + h + 1, pz + j, d > 6 ? block(M.olive!, Shape.slab) : M.olive!) } break }
    case 'araucaria': { const h = 9 + Math.floor(r(1) * 4); log(h, M.pine!); for (const [k, w] of [[0, 3.6], [1, 2.6], [-2, 2.2]] as const) for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) { const d = i * i + j * j; if (d < w * w && (k !== 0 || d > 1)) put(x + i, y + h + k, z + j, d > (w - 1) ** 2 && k === 0 ? M.spruce! : block(M.spruce!, Shape.slab)) } break }
    case 'cypress': { const h = 5 + Math.floor(r(1) * 4); log(1, M.pine!); for (let k = 2; k <= h; k++) { put(x, y + k, z, M.spruce!); if (k < h - 1) for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) put(x + i!, y + k, z + j!, block(M.spruce!, Shape.slope, i === 1 ? 3 : i === -1 ? 1 : j === 1 ? 0 : 2)) } break }
    case 'cactus': { const h = 3 + Math.floor(r(1) * 3); log(h, block(M.cactus!, Shape.pillar)); const [i, j] = r(2) < 0.5 ? [1, 0] : [0, 1]; put(x + i, y + 2, z + j, block(M.cactus!, Shape.pillar)); if (r(3) < 0.6) put(x - i, y + 3, z - j, block(M.cactus!, Shape.pillar)); break }
    case 'shrub': put(x, y + 1, z, r(1) < 0.4 ? M.olive! : block(M.olive!, Shape.slab)); break
  }
}
/** The tree of a cell of 4 by 4 blocks, if it has one. */
export function treeAt(e: Earth, tx: number, tz: number, c: Column): { x: number; z: number } | null {
  const chance = hash(tx & 4095, tz, 51), x = tx * 4 + Math.floor(hash(tx & 4095, tz, 52) * 4), z = tz * 4 + Math.floor(hash(tx & 4095, tz, 53) * 4)
  if (chance > 0.65) return null
  e.column(x, z, c)
  return c.w || chance >= c.tree || !c.kind ? null : { x, z }
}

/** `low` is the lowest ground of the chunk. Everything below is buried. */
export type ChunkData = { cx: number; cz: number; sections: Section[]; low: number }
const col = newColumn()
/** All blocks of a chunk, from the data and the seed only. */
export function generate(e: Earth, cx: number, cz: number): ChunkData {
  let low = TOP
  const buf: (Uint16Array | null)[] = Array(SECTIONS).fill(null), X = cx * CS, Z = cz * CS
  const set = (i: number, y: number, k: number, b: number) => { (buf[y >> 5] ??= new Uint16Array(SV))[i + k * CS + (y & 31) * 1024] = b }
  const get = (i: number, y: number, k: number) => buf[y >> 5]?.[i + k * CS + (y & 31) * 1024] ?? 0
  for (let k = 0; k < CS; k++) for (let i = 0; i < CS; i++) {
    const x = X + i, z = Z + k, c = e.column(x, z, col), { y, w } = c, band = Math.floor(noise(x, z, 64, 21) * 4); if (y < low) low = y
    for (let h = 0; h <= y; h++) {
      let b = h > y - 1 ? c.top : h > y - 4 ? c.under : c.rock
      if (b === M.redrock) { const s = (h + band + 64) % 11; if (s < 2) b = M.limestone!; else if (s === 6) b = M.terracotta! }
      else if (b === M.rock && (h + band + 64) % 17 < 2) b = M.basalt!
      set(i, h, k, h === 0 ? M.basalt! : b)
    }
    if (c.snow && !w) set(i, y, k, M.snow!)
    for (let h = y + 1; h <= w; h++) set(i, h, k, WATER)
    if (w && c.snow) set(i, w, k, M.ice!)
    // Small plants.
    const r = hash(wrapX(x), z, 41), lush = noise(x, z, 16, 42)
    if (w) {
      const d = w - y
      if (w === SEA && d > 2 && d < 16 && !c.snow) {
        if (Math.abs(c.lat) < 29 && lush > 0.25 && r < 0.3) { const m = r < 0.12 ? M.coral! : r < 0.2 ? M.coral2! : 0; if (m) { set(i, y + 1, k, m); if (r < 0.05 && d > 4) set(i, y + 2, k, block(m, Shape.pillar)) } else set(i, y + 1, k, plant(M.kelp!)) }
        else if (r < 0.05 + lush * 0.1) set(i, y + 1, k, plant(M.kelp!))
      } else if (d === 2 && r < 0.05) set(i, y + 1, k, plant(M.kelp!))
    } else if (!c.snow) {
      let m = 0
      if (c.top === M.meadow) m = r < 0.14 + lush * 0.12 ? M.tuft! : r > 0.985 - Math.max(0, lush) * 0.05 ? (lush > 0.35 ? M.poppy! : hash(x, z, 43) < 0.5 ? M.daisy! : M.violet!) : 0
      else if (c.top === M.jungle) m = r < 0.2 ? M.fern! : r > 0.985 ? M.poppy! : r > 0.9 ? M.tuft! : 0
      else if (c.top === M.savanna) m = r < 0.26 + lush * 0.2 ? M.drytuft! : 0
      else if (c.top === M.steppe) m = r < 0.13 + lush * 0.12 ? M.drytuft! : r > 0.994 ? M.violet! : 0
      else if (c.top === M.needles) m = r < 0.08 ? M.fern! : 0
      else if (c.top === M.moss) m = r < 0.05 ? M.drytuft! : r > 0.985 ? M.violet! : 0
      else if ((c.top === M.sand || c.top === M.redsand) && c.cls > 3) m = r < 0.006 ? M.twigs! : 0
      if (c.wet > 0.75 && r > 0.6 && r < 0.75) m = M.reeds!
      if (m) set(i, y + 1, k, plant(m))
    }
  }
  const put: Put = (x, y, z, b, force) => { const i = x - X, k = z - Z; if (i < 0 || k < 0 || i > 31 || k > 31 || y >= TOP) return; const o = get(i, y, k); if (o === 0 || (o & 0x780) === Shape.plant << 7 || (force && o !== WATER)) set(i, y, k, b) }
  for (let tz = (Z >> 2) - 2; tz <= (Z >> 2) + 9; tz++) for (let tx = (X >> 2) - 2; tx <= (X >> 2) + 9; tx++) { const t = treeAt(e, tx, tz, col); if (t) growTree(col.kind, t.x, col.y, t.z, put) }
  return { cx, cz, sections: buf.map(s => s ? shrink(s) : 0), low }
}
export function shrink(s: Uint16Array): Section { const a = s[0]!; for (let i = 1; i < SV; i++) if (s[i] !== a) return s; return a }
