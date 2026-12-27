import { TOP } from '../world/geo.ts'
/** Changes of one chunk as small numbers: 18 bits for the place and 14 bits for the block. */
export const pack = (edits: ReadonlyMap<number, number>): Uint32Array => { const out = new Uint32Array(edits.size); let i = 0; for (const [at, b] of edits) out[i++] = (at << 14 | b) >>> 0; return out }
export const unpack = (v: ArrayLike<number>): number[] => { const out: number[] = []; for (let i = 0; i < v.length; i++) out.push(v[i]! >>> 14, v[i]! & 16383); return out }
export type Saved = { chunks: Map<number, Uint32Array>; meta: Record<string, unknown> }
const text64 = (v: Uint32Array) => { let s = ''; const b = new Uint8Array(v.buffer, v.byteOffset, v.byteLength); for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s) }
export const writeWorld = (s: Saved) => JSON.stringify({ format: 'orbe-world', version: 1, meta: s.meta, chunks: Object.fromEntries([...s.chunks].map(([k, v]) => [k, text64(v)])) })
export function readWorld(source: string): Saved | null {
  try {
    const f = JSON.parse(source) as { format?: string; version?: number; meta?: Record<string, unknown>; chunks?: Record<string, string> }; if (f.format !== 'orbe-world' || f.version !== 1 || !f.chunks) return null
    const chunks = new Map<number, Uint32Array>()
    for (const [k, t] of Object.entries(f.chunks)) { const key = Number(k); if (!Number.isInteger(key) || key < 0 || key >= 512 * 376) return null; const b = Uint8Array.from(atob(t), c => c.charCodeAt(0)); if (b.length % 4) return null; const v = new Uint32Array(b.buffer); if (v.some(n => n >>> 14 >= TOP * 1024)) return null; chunks.set(key, v) }
    return { chunks, meta: typeof f.meta === 'object' && f.meta ? f.meta : {} }
  } catch { return null }
}
const ask = <T>(r: IDBRequest<T>) => new Promise<T>((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) })
/** The save place in the browser. Only changes of the player are kept there. */
export class Store {
  private constructor(private readonly db: IDBDatabase) {}
  static async open(name = 'orbe-blocks'): Promise<Store> { const r = indexedDB.open(name, 1); r.onupgradeneeded = () => { r.result.createObjectStore('chunks'); r.result.createObjectStore('meta') }; return new Store(await ask(r)) }
  async load(): Promise<Saved> {
    const t = this.db.transaction(['chunks', 'meta']), c = t.objectStore('chunks'), m = t.objectStore('meta'), [ck, cv, mk, mv] = await Promise.all([ask(c.getAllKeys()), ask(c.getAll()), ask(m.getAllKeys()), ask(m.getAll())])
    return { chunks: new Map(ck.map((k, i) => [Number(k), cv[i] as Uint32Array])), meta: Object.fromEntries(mk.map((k, i) => [String(k), mv[i]])) }
  }
  private done(t: IDBTransaction) { return new Promise<void>((ok, no) => { t.oncomplete = () => ok(); t.onerror = t.onabort = () => no(t.error) }) }
  /** Writes all given parts together, or none of them. */
  write(chunks: Iterable<[number, Uint32Array]>, meta: Record<string, unknown>) {
    const t = this.db.transaction(['chunks', 'meta'], 'readwrite', { durability: 'relaxed' }), c = t.objectStore('chunks'), m = t.objectStore('meta')
    for (const [k, v] of chunks) c.put(v, k); for (const [k, v] of Object.entries(meta)) m.put(v, k); return this.done(t)
  }
  replace(s: Saved) { const t = this.db.transaction(['chunks', 'meta'], 'readwrite'), c = t.objectStore('chunks'), m = t.objectStore('meta'); c.clear(); m.clear(); for (const [k, v] of s.chunks) c.put(v, k); for (const [k, v] of Object.entries(s.meta)) m.put(v, k); return this.done(t) }
}
