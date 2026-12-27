import { deflateSync } from 'node:zlib'
const TABLE = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ n >>> 1 : n >>> 1; return n >>> 0 })
const crc = (b: Uint8Array) => { let c = 0xffffffff; for (const v of b) c = TABLE[(c ^ v) & 255]! ^ c >>> 8; return (c ^ 0xffffffff) >>> 0 }
const part = (name: string, body: Uint8Array) => { const b = Buffer.concat([Buffer.from(name), body]), out = Buffer.alloc(b.length + 8); out.writeUInt32BE(body.length, 0); b.copy(out, 4); out.writeUInt32BE(crc(b), b.length + 4); return out }
/** A small PNG with few colours. */
export function png({ w, h, data }: { w: number; h: number; data: Uint8ClampedArray }, colours = 32): Buffer {
  const count = new Map<number, number>(), of = (i: number) => (data[i]! >> 3) << 10 | (data[i + 1]! >> 3) << 5 | data[i + 2]! >> 3
  for (let i = 0; i < data.length; i += 4) count.set(of(i), (count.get(of(i)) ?? 0) + 1)
  // The most used colour first, then always the one that is used much and far from the others.
  const all = [...count].map(([k, n]) => ({ c: [k >> 10, k >> 5 & 31, k & 31], n, d: 1e9, k })), list: typeof all = []
  while (list.length < colours && list.length < all.length) { let b = all[0]!; for (const v of all) if (v.d * Math.pow(v.n, 0.6) > b.d * Math.pow(b.n, 0.6)) b = v; list.push(b); for (const v of all) v.d = Math.min(v.d, v.c.reduce((s, q, i) => s + (q - b.c[i]!) ** 2, 0)) }
  const near = new Map(all.map(v => { let best = 1e9, at = 0; list.forEach((l, i) => { const d = v.c.reduce((s, q, j) => s + (q - l.c[j]!) ** 2, 0); if (d < best) { best = d; at = i } }); return [v.k, at] })), rows = Buffer.alloc((w + 1) * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) rows[y * (w + 1) + 1 + x] = near.get(of((y * w + x) * 4))!
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 3
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part('IHDR', head), part('PLTE', Uint8Array.from(list.flatMap(l => l.c.map(v => v << 3 | v >> 2)))), part('IDAT', deflateSync(rows, { level: 9 })), part('IEND', new Uint8Array())])
}
