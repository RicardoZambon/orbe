import type { Earth } from '../world/earth.ts'
import { chunkKey, SECTIONS } from '../world/gen.ts'
import { H, W } from '../world/geo.ts'
import type { SectionMesh } from '../world/mesh.ts'
import { meshSection } from '../world/mesh.ts'
import type { Padded, World } from '../world/store.ts'
import type { Answer, Job } from '../world/jobs.ts'
import { runner } from '../world/jobs.ts'
import EarthWorker from '../world/worker.ts?worker&inline'

const CX = W / 32, CZ = H / 32
type Without<T> = T extends unknown ? Omit<T, 'id'> : never
type Near = { ux: number; cz: number; key: number; state: 'gen' | 'here' | 'mesh' | 'done'; version: Uint16Array; dead: boolean }
export type FarTile = { level: number; tx: number; tz: number; state: 'wait' | 'done' }
export const FAR = [{ step: 4, size: 128, cells: 32 }, { step: 16, size: 512, cells: 32 }] as const
/** Decides what to load, in which order, and gives the work to the workers. It draws nothing. */
export class Stream {
  readonly near = new Map<number, Near>(); readonly far = new Map<string, FarTile>()
  radius = 8; farRange = [640, 2600]
  onMesh: (ux: number, cz: number, s: number, m: SectionMesh) => void = () => {}
  onDrop: (key: number) => void = () => {}
  onFar: (key: string, t: FarTile, m: SectionMesh | null) => void = () => {}
  onReady: () => void = () => {}
  readonly times = { gen: [] as number[], mesh: [] as number[], far: [] as number[], edit: [] as number[] }
  private pool: { post: (j: Job, move: ArrayBufferLike[]) => void; busy: number }[] = []; /** True when the page does the work itself. */ alone = false; private readonly waits = new Map<number, (a: Answer) => void>(); private id = 0; private started = 0
  private ring: [number, number, number][] = []; private ringR = 0; private readonly dirty = new Set<number>()
  uc = 0; uz = 0
  constructor(readonly world: World, count: number, data: Uint8Array, rivers: [number, number[]][], earth: Earth) {
    const hear = (slot: { busy: number }, a: Answer) => { slot.busy--; const f = this.waits.get(a.id); this.waits.delete(a.id); f?.(a); this.pump() }
    const local = () => { this.alone = true; this.started = 1; const run = runner(earth), slot = { post: (j: Job) => { setTimeout(() => hear(slot, run(j).answer)) }, busy: 1 }; this.pool = [slot]; this.onReady() }
    for (let i = 0; i < count; i++) {
      let w: Worker; try { w = new EarthWorker() } catch { break }
      const slot = { post: (j: Job, move: ArrayBufferLike[]) => w.postMessage(j, move as Transferable[]), busy: 1 }; this.pool.push(slot)
      w.onmessage = (e: MessageEvent<Answer>) => hear(slot, e.data)
      // A worker that cannot start leaves the pool. One that fails later is reported.
      w.onerror = e => { console.error('worker', e.message); if (!this.started) { this.pool = this.pool.filter(p => p !== slot); if (!this.pool.length) local() } }
      this.waits.set(++this.id, () => { if (++this.started === 1) this.onReady() }); w.postMessage({ id: this.id, kind: 'earth', data, rivers } satisfies Job)
    }
    if (!this.pool.length) local()
    world.onDirty = (cx, cz, s) => this.dirty.add(chunkKey(cx, cz) * SECTIONS + s)
  }
  private send(job: Without<Job>, then: (a: Answer) => void, move: ArrayBufferLike[] = []): void {
    const slot = this.pool.reduce((a, b) => b.busy < a.busy ? b : a); slot.busy++; this.waits.set(++this.id, then); slot.post({ ...job, id: this.id }, move)
  }
  private keep(list: number[], v: number) { list.push(v); if (list.length > 200) list.shift() }
  get pending() { return this.waits.size }
  /** Share of the near land that is ready, 0 to 1. */
  get ready() { const r = Math.min(this.radius, 5); let a = 0, n = 0; for (const [dx, dz, d] of this.ring) if (d <= r) { const cz = this.uz + dz; if (cz < 0 || cz >= CZ) continue; n++; if (this.near.get(this.key(this.uc + dx, cz))?.state === 'done') a++ } return n ? a / n : 0 }
  private key(ux: number, cz: number) { return chunkKey(((ux % CX) + CX) % CX, cz) }
  clear() { for (const [k, n] of this.near) { n.dead = true; this.world.drop(k); this.onDrop(k) } this.near.clear(); for (const [k, t] of this.far) this.onFar(k, t, null); this.far.clear(); this.dirty.clear() }

  /** Call once per frame with the place of the player. */
  update(x: number, z: number) {
    const uc = Math.floor(x / 32), uz = Math.floor(z / 32)
    if (this.ringR !== this.radius) { this.ringR = this.radius; this.ring = []; const r = this.radius + 2; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const d = Math.hypot(i, j); if (d <= this.radius + 1.5) this.ring.push([i, j, d]) } this.ring.sort((a, b) => a[2] - b[2]) }
    this.uc = uc; this.uz = uz
    for (const [k, n] of this.near) if (Math.hypot(n.ux - uc, n.cz - uz) > this.radius + 2.6) { n.dead = true; this.near.delete(k); this.world.drop(k); this.onDrop(k) }
    for (const [k, t] of this.far) { const f = FAR[t.level]!; if (Math.max(Math.abs((t.tx + 0.5) * f.size - x), Math.abs((t.tz + 0.5) * f.size - z)) > this.farRange[t.level]! + f.size * 1.5) { this.far.delete(k); this.onFar(k, t, null) } }
    this.pump(); this.redo(x, z)
  }
  private pump() {
    if (!this.started) return
    let room = this.pool.reduce((s, p) => s + Math.max(0, 3 - p.busy), 0)
    const near = (from: number, to: number) => { for (const [i, j, d] of this.ring) { if (!room) return; if (d < from || d >= to) continue; if (this.step(this.uc + i, this.uz + j, d)) room-- } }
    near(0, 3.5)
    for (const level of [1, 0]) for (const [tx, tz] of this.tiles(level)) { if (!room) return; const k = `${level}:${tx}:${tz}`; if (this.far.has(k)) continue; const f = FAR[level]!, t: FarTile = { level, tx, tz, state: 'wait' }; this.far.set(k, t); room--; this.send({ kind: 'far', x: tx * f.size, z: tz * f.size, step: f.step, n: f.cells }, a => { this.keep(this.times.far, a.ms); if (this.far.get(k) === t) { t.state = 'done'; this.onFar(k, t, a.far!) } }) }
    near(3.5, 99)
  }
  private tiles(level: number): [number, number][] {
    const f = FAR[level]!, r = Math.ceil(this.farRange[level]! / f.size), x = Math.floor((this.uc + 0.5) * 32 / f.size), z = Math.floor((this.uz + 0.5) * 32 / f.size), out: [number, number, number][] = []
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if ((z + j + 1) * f.size > 0 && (z + j) * f.size < H) out.push([x + i, z + j, i * i + j * j])
    return out.sort((a, b) => a[2] - b[2]) as unknown as [number, number][]
  }
  /** Starts the next work for a chunk. Returns true when a job was sent. */
  private step(ux: number, cz: number, d: number): boolean {
    if (cz < 0 || cz >= CZ) return false
    const key = this.key(ux, cz), n = this.near.get(key)
    if (!n) {
      const c: Near = { ux, cz, key, state: 'gen', version: new Uint16Array(SECTIONS), dead: false }; this.near.set(key, c)
      this.send({ kind: 'chunk', cx: ((ux % CX) + CX) % CX, cz }, a => { this.keep(this.times.gen, a.ms); if (!c.dead) { this.world.add(a.chunk!); c.state = 'here' } }); return true
    }
    if (n.state !== 'here' || d > this.radius) return false
    let low = 999
    for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { if (cz + j < 0 || cz + j >= CZ) continue; const c = this.world.chunks.get(this.key(ux + i, cz + j)); if (!c) return false; low = Math.min(low, c.low) }
    const cx = ((ux % CX) + CX) % CX, c = this.world.chunks.get(key)!, parts: (Padded & { s: number })[] = []
    for (let s = 0; s < SECTIONS; s++) { if (c.sections[s] === 0 || (s + 1) * 32 <= low - 1) continue; const p = this.world.padded(cx, cz, s); if (p) parts.push({ s, ...p }) }
    n.state = 'mesh'; const version = n.version.slice()
    this.send({ kind: 'mesh', parts }, a => { this.keep(this.times.mesh, a.ms); if (n.dead) return; n.state = 'done'; for (const m of a.meshes!) if (n.version[m.s] === version[m.s]) this.onMesh(ux, cz, m.s, m.mesh); this.onMesh(ux, cz, -1, { solid: null, water: null }) }, parts.flatMap(p => [p.blocks.buffer, p.tops.buffer, p.deep.buffer]))
    return true
  }
  /** Draws changed sections again, near ones first, in the same frame if time allows. */
  private redo(x: number, z: number) {
    if (!this.dirty.size) return
    const start = performance.now(), list = [...this.dirty].map(k => { const n = this.near.get(Math.floor(k / SECTIONS)); return { k, n, d: n ? Math.hypot((n.ux + 0.5) * 32 - x, (n.cz + 0.5) * 32 - z) : 0 } }).sort((a, b) => a.d - b.d)
    for (const { k, n } of list) {
      // Not drawn yet: the first drawing will read the new blocks.
      if (!n || n.state === 'gen' || n.state === 'here') { this.dirty.delete(k); continue }
      const s = k % SECTIONS, t = performance.now(); if (t - start > 9) return
      const p = this.world.padded(((n.ux % CX) + CX) % CX, n.cz, s); if (!p) continue // A neighbour is missing. The mark stays until it is back.
      this.dirty.delete(k)
      n.version[s]!++; this.onMesh(n.ux, n.cz, s, meshSection(p.blocks, p.tops, s, p.deep)); this.keep(this.times.edit, performance.now() - t)
    }
  }
}
export type { Earth }
