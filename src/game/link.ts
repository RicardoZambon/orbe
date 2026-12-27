import { material, matOf, shapeOf, turnOf, validTurn, WATER, block } from '../world/blocks.ts'
import type { Cell } from './history.ts'
import { allCells, kitOf, type Kit } from './model.ts'
/** A small building as text for a link. Everything is inside the link: nothing is sent to a server. */
export const LINK_MOST = 6000
const pipe = async (b: Uint8Array, t: CompressionStream | DecompressionStream, most = Infinity): Promise<Uint8Array | null> => {
  const r = new Blob([b as Uint8Array<ArrayBuffer>]).stream().pipeThrough(t as unknown as ReadableWritablePair<Uint8Array, Uint8Array<ArrayBuffer>>).getReader(), parts: Uint8Array[] = []; let n = 0
  for (;;) { const { done, value } = await r.read(); if (done) break; n += value.length; if (n > most) { void r.cancel(); return null } parts.push(value) }
  const out = new Uint8Array(n); let at = 0; for (const p of parts) { out.set(p, at); at += p.length } return out
}
/** Returns null when the building is too large for a link. */
export async function toLink(k: Kit, lang: 'pt' | 'en' = 'pt'): Promise<string | null> {
  const cells = allCells(k), [w, h, d] = k.size, out: number[] = [1], name = new TextEncoder().encode(k.name[lang].slice(0, 60)); if (cells.length > 60000) return null
  const kinds = [...new Set(cells.map(c => c[3]))], num = (v: number) => { while (v > 127) { out.push(v & 127 | 128); v >>= 7 } out.push(v) }
  out.push(name.length, ...name, w, h, d); num(kinds.length); for (const b of kinds) out.push(b & 255, b >> 8)
  // Runs of equal blocks, floor by floor. 0 is empty.
  const at = new Map(cells.map(([x, y, z, b]) => [x + w * (z + d * y), kinds.indexOf(b) + 1])); let was = -1, n = 0
  for (let i = 0; i <= w * h * d; i++) { const v = i < w * h * d ? at.get(i) ?? 0 : -1; if (v === was) { n++; continue } if (n) { num(was); num(n) } was = v; n = 1 }
  const z = (await pipe(Uint8Array.from(out), new CompressionStream('deflate-raw')))!; if (z.length * 4 / 3 > LINK_MOST) return null
  let s = ''; for (const v of z) s += String.fromCharCode(v); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
/** Reads the text of a link. Every number is checked. Returns null when it is not a building. */
export async function fromLink(text: string, id: string): Promise<Kit | null> {
  try {
    if (!/^[\w-]+$/.test(text) || text.length > LINK_MOST * 2) return null
    const b = await pipe(Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), new DecompressionStream('deflate-raw'), 1 << 20); if (!b || b[0] !== 1) return null
    let p = 2 + b[1]!; const name = new TextDecoder().decode(b.subarray(2, p)).replace(/[\u0000-\u001f]/g, '').trim().slice(0, 60), num = () => { let v = 0, s = 0; for (;;) { const c = b[p++]; if (c === undefined || s > 21) throw new Error('cut'); v |= (c & 127) << s; if (c < 128) return v; s += 7 } }
    const [w, h, d] = [b[p++]!, b[p++]!, b[p++]!]; if (!w || !h || !d || w > 128 || h > 200 || d > 128) return null
    const kinds: number[] = [], many = num(); if (!many || many > 2000) return null
    for (let i = 0; i < many; i++) { const v = b[p++]! | b[p++]! << 8, m = matOf(v), s = shapeOf(v); if (!Number.isInteger(v) || !material(m) || s > 7 || !validTurn(s, turnOf(v)) || (m === WATER && v !== WATER) || block(m, s, turnOf(v)) !== v) return null; kinds.push(v) }
    const cells: Cell[] = []; let i = 0
    while (i < w * h * d) { const v = num(), n = num(); if (!n || i + n > w * h * d || v > many) return null; if (v) { if (cells.length + n > 60000) return null; for (let k = i; k < i + n; k++) cells.push([k % w, Math.floor(k / (w * d)), Math.floor(k / w) % d, kinds[v - 1]!]) } i += n }
    return cells.length ? kitOf({ size: [w, h, d], steps: [{ name: { pt: '', en: '' }, cells }] }, id, name || 'Orbe') : null
  } catch { return null }
}
