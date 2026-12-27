import { Earth } from './earth.ts'
import { generate, type ChunkData } from './gen.ts'
import { meshFar } from './far.ts'
import { meshSection, type SectionMesh } from './mesh.ts'
import type { Grid } from './pack.ts'
import type { Padded } from './store.ts'
export type Job = { id: number; kind: 'earth'; grid: Grid; rivers: [number, number[]][] } | { id: number; kind: 'chunk'; cx: number; cz: number } | { id: number; kind: 'mesh'; parts: (Padded & { s: number })[] } | { id: number; kind: 'far'; x: number; z: number; step: number; n: number }
export type Answer = { id: number; ms: number; chunk?: ChunkData; meshes?: { s: number; mesh: SectionMesh }[]; far?: SectionMesh }
const buffers = (m: SectionMesh) => [m.solid, m.water].flatMap(x => x ? [x.a.buffer, x.b.buffer] : [])
/** Does the slow work. It runs in a worker, or in the page when the browser allows no worker. */
export function runner(earth?: Earth): (j: Job) => { answer: Answer; move: ArrayBufferLike[] } {
  return j => {
    const t = performance.now(), ms = () => performance.now() - t
    if (j.kind === 'earth') { earth ??= new Earth(j.grid, j.rivers); return { answer: { id: j.id, ms: ms() }, move: [] } }
    if (j.kind === 'chunk') { const chunk = generate(earth!, j.cx, j.cz); return { answer: { id: j.id, ms: ms(), chunk }, move: chunk.sections.flatMap(s => typeof s === 'number' ? [] : [s.buffer]) } }
    if (j.kind === 'mesh') { const meshes = j.parts.map(p => ({ s: p.s, mesh: meshSection(p.blocks, p.tops, p.s, p.deep) })); return { answer: { id: j.id, ms: ms(), meshes }, move: meshes.flatMap(m => buffers(m.mesh)) } }
    const far = meshFar(earth!, j.x, j.z, j.step, j.n); return { answer: { id: j.id, ms: ms(), far }, move: buffers(far) }
  }
}
