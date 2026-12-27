/** Lossless packing of the Earth grid. Each number is coded with the chance learned from its neighbours,
 *  which makes the file about a third smaller than gzip. Only whole numbers are used, so every browser gets the same result. */
export const PW = 3600, PH = 1800
const N = PW * PH
interface Coder { bit(p: Uint16Array, at: number, b: number): number }
/** Reads or writes one bit with the mean of two chances, a quick one and a slow one. */
class Reader implements Coder {
  private range = 0xffffffff; private code = 0; at = 0
  constructor(private readonly d: Uint8Array) { for (let i = 0; i < 4; i++) this.code = (this.code * 256 + this.next()) >>> 0 }
  private next() { return this.at < this.d.length ? this.d[this.at++]! : 0 }
  bit(p: Uint16Array, i: number): number {
    const a = p[i]!, b = p[i + 1]!, cut = (this.range >>> 13) * ((a + b) >>> 4); let r: number
    if (this.code < cut) { this.range = cut; p[i] = a + ((65535 - a) >> 4); p[i + 1] = b + ((65535 - b) >> 7); r = 1 } else { this.code = (this.code - cut) >>> 0; this.range -= cut; p[i] = a - (a >> 4); p[i + 1] = b - (b >> 7); r = 0 }
    while (this.range < 0x1000000) { this.range = (this.range << 8) >>> 0; this.code = ((this.code << 8) | this.next()) >>> 0 }
    return r
  }
}
class Writer implements Coder {
  private low = 0; private range = 0xffffffff; readonly out: number[] = []
  bit(p: Uint16Array, i: number, v: number): number {
    const a = p[i]!, b = p[i + 1]!, cut = (this.range >>> 13) * ((a + b) >>> 4)
    if (v) { this.range = cut; p[i] = a + ((65535 - a) >> 4); p[i + 1] = b + ((65535 - b) >> 7) } else { this.low += cut; this.range -= cut; p[i] = a - (a >> 4); p[i + 1] = b - (b >> 7) }
    while (this.range < 0x1000000) { this.shift(); this.range = (this.range << 8) >>> 0 }
    return v
  }
  private shift() { if (this.low >= 0x100000000) { this.low -= 0x100000000; for (let k = this.out.length - 1; k >= 0; k--) { if (this.out[k] === 255) this.out[k] = 0; else { this.out[k]!++; break } } } this.out.push(Math.floor(this.low / 0x1000000)); this.low = (this.low % 0x1000000) * 256 }
  end(): Uint8Array { for (let i = 0; i < 4; i++) this.shift(); return Uint8Array.from(this.out) }
}
const fresh = (n: number) => new Uint16Array(n * 2).fill(32768)
/** A signed number: zero or not, sign, then its size in small steps. */
function signed(c: Coder, p: Uint16Array, ctx: number, side: number, v: number): number {
  const base = ctx * 48
  if (!c.bit(p, base * 2, v ? 1 : 0)) return 0
  const minus = c.bit(p, (base + 1 + side) * 2, v < 0 ? 1 : 0), a = Math.abs(v); let n = 1
  while (n < 18 && c.bit(p, (base + 4 + n) * 2, a > n ? 1 : 0)) n++
  if (n === 18) { let k = 0; const rest = a - 18; while (c.bit(p, (base + 24 + k) * 2, rest + 1 >= 2 << k ? 1 : 0)) k++; let r = 1; for (let i = k - 1; i >= 0; i--) r = r * 2 + c.bit(p, (base + 38 + Math.min(i, 8)) * 2, (rest + 1) >> i & 1); n = 18 + r - 1 }
  return minus ? -n : n
}
/** A small number from a tree of bits. */
function small(c: Coder, p: Uint16Array, ctx: number, bits: number, v: number): number { let n = 1; for (let i = bits - 1; i >= 0; i--) n = n * 2 + c.bit(p, (ctx << bits | n) * 2, v >> i & 1); return n - (1 << bits) }
/** Are all cells around the next 16 the same? Then one bit can say that the 16 are the same too. */
const calm = (a: ArrayLike<number>, i: number) => { if (i < PW) return false; const v = a[i - 1]!; for (let k = i - PW - 1; k <= i - PW + 16; k++) if (a[k] !== v) return false; return true }
const flat = (a: ArrayLike<number>, i: number) => { const v = a[i - 1]!; for (let k = i; k < i + 16; k++) if (a[k] !== v) return false; return true }
const step = (s: number) => s < 3 ? s : s < 5 ? 3 : s < 8 ? 4 : s < 12 ? 5 : s < 17 ? 6 : s < 24 ? 7 : s < 34 ? 8 : s < 50 ? 9 : s < 80 ? 10 : 11
/** The data of the whole Earth, 0.1 degree for each cell. */
export type Grid = { h: Int16Array; cls: Uint8Array; mix: Uint8Array; rough: Uint8Array; id: Uint16Array; levels: Uint16Array }
/** Goes through all planes row by row. It stops after each row, so that reading can wait for more bytes. */
function* run(c: Coder, g: Grid): Generator<void, void> {
  const { h, cls, mix, rough, id } = g
  // Land and lake share, then climate and lake number: most cells equal a neighbour.
  const same = (a: Uint8Array | Uint16Array, bits: number, near: (i: number) => number, nn: number) => {
    const ps = fresh(nn * 6 * 2), pv = fresh(1 << 2 * bits)
    return (from: number) => { for (let i = from; i < from + PW; i++) {
      if ((i & 15) === 0) { const k = calm(a, i); if (k && c.bit(ps, (nn * 5 + near(i)) * 4, flat(a, i) ? 1 : 0)) { a.fill(a[i - 1]!, i, i + 16); i += 15; continue } }
      const x = i % PW, l = x ? a[i - 1]! : i ? a[i - 1]! : 0, u = i >= PW ? a[i - PW]! : 0, ul = x && i >= PW ? a[i - PW - 1]! : 0, ur = i >= PW ? a[i - PW + 1]! : 0
      const ctx = (l === u ? (u === ur ? (l === ul ? 0 : 1) : 2) : u === ur ? 3 : 4) + 5 * near(i)
      if (c.bit(ps, ctx * 4, a[i] === l ? 1 : 0)) { a[i] = l; continue }
      if (u !== l && c.bit(ps, ctx * 4 + 2, a[i] === u ? 1 : 0)) { a[i] = u; continue }
      a[i] = small(c, pv, l, bits, a[i]!)
    } }
  }
  const m = same(mix, 8, () => 0, 1), k = same(cls, 5, i => (mix[i]! & 15) < 1 ? 0 : (mix[i]! & 15) > 14 ? 1 : 2, 3), d = same(id, 9, i => mix[i]! >> 4 ? 1 : 0, 2)
  const pr = fresh(3 * 16 * 16 * 32), ph = fresh(2 * 12 * 6 * 48), pf = fresh(2), e = new Int16Array(N)
  let still = false
  const row = (from: number) => { for (let i = from; i < from + PW; i++) {
    const x = i % PW, l = i ? rough[i - 1]! : 0, u = i >= PW ? rough[i - PW]! : 0, ur = i >= PW ? rough[i - PW + 1]! : 0, land = (mix[i]! & 15) >= 8
    if ((i & 15) === 0) still = calm(rough, i) && !!c.bit(pf, 0, flat(rough, i) ? 1 : 0)
    if (still) rough[i] = l; else rough[i] = small(c, pr, ((mix[i]! & 15) < 1 ? 0 : land ? 2 : 1) * 256 + Math.min(15, (l + u + 1) >> 1) * 16 + Math.min(15, Math.abs(l - u) * 2 + (ur > u ? 1 : 0)), 4, rough[i]!)
    // Height: the difference to a guess from three neighbours. The sea has whole blocks only.
    const a = x ? h[i - 1]! : 0, b = i >= PW ? h[i - PW]! : 0, d = x && i >= PW ? h[i - PW - 1]! : 0, q = i >= PW && x < PW - 1 ? h[i - PW + 1]! : b, unit = land ? 1 : 4
    let guess = Math.max(Math.min(a, b), Math.min(Math.max(a, b), a + b - d)); guess = (guess * 3 + ((a + q) >> 1)) >> 2; if (!land) guess = Math.round(guess / 4) * 4
    const el = x ? e[i - 1]! : 0, eu = i >= PW ? e[i - PW]! : 0, busy = Math.abs(el) + Math.abs(eu) + (Math.abs(q - b) + Math.abs(a - d) >> 1)
    const s = signed(c, ph, ((land ? 0 : 1) * 12 + step(busy >> (land ? 0 : 2))) * 6 + (land ? Math.min(5, rough[i]! + 1 >> 1) : Math.min(5, step(Math.abs(b - d) >> 2))), el > 0 ? 2 : el < 0 ? 0 : 1, (h[i]! - guess) / unit)
    e[i] = s * unit; h[i] = guess + s * unit
  } }
  for (let i = 0; i < N; i += PW) { m(i); k(i); d(i); row(i); yield }
}
const empty = (levels: Uint16Array): Grid => ({ h: new Int16Array(N), cls: new Uint8Array(N), mix: new Uint8Array(N), rough: new Uint8Array(N), id: new Uint16Array(N), levels })
export function encode(g: Grid): Uint8Array {
  const w = new Writer(); for (const _ of run(w, g)); const body = w.end(), n = g.levels.length, out = new Uint8Array(2 + n * 2 + body.length); out[0] = n & 255; out[1] = n >> 8
  g.levels.forEach((v, i) => { out[2 + i * 2] = v & 255; out[3 + i * 2] = v >> 8 }); out.set(body, 2 + n * 2); return out
}
/** Reads the packed Earth while it still arrives. */
export class Unpacker {
  private readonly buf: Uint8Array; private have = 0; private grid: Grid | null = null; private reader: Reader | null = null; private rows: Generator<void, void> | null = null
  constructor(readonly size: number) { this.buf = new Uint8Array(size) }
  /** Takes the next bytes. Returns the Earth once everything is read. */
  feed(part: Uint8Array): Grid | null {
    this.buf.set(part, this.have); this.have += part.length; const all = this.have >= this.size
    if (!this.rows) { if (this.have < 4096 && !all) return null; const n = this.buf[0]! | this.buf[1]! << 8, l = new Uint16Array(n); for (let i = 0; i < n; i++) l[i] = this.buf[2 + i * 2]! | this.buf[3 + i * 2]! << 8; this.grid = empty(l); this.reader = new Reader(this.buf.subarray(2 + n * 2)); this.rows = run(this.reader, this.grid) }
    // One row never needs this many bytes.
    while (all || this.have - this.reader!.at > 40000) if (this.rows.next().done) return this.grid
    return null
  }
}
export const decode = (packed: Uint8Array): Grid => new Unpacker(packed.length).feed(packed)!
