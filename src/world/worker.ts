import { Earth } from './earth.ts'
import { generate, type ChunkData } from './gen.ts'
import { meshFar } from './far.ts'
import { meshSection, type SectionMesh } from './mesh.ts'
export type Job = { id: number; kind: 'earth'; data: Uint8Array; rivers: [number, number[]][] } | { id: number; kind: 'chunk'; cx: number; cz: number } | { id: number; kind: 'mesh'; parts: { s: number; blocks: Uint16Array; tops: Uint8Array }[] } | { id: number; kind: 'far'; x: number; z: number; step: number; n: number }
export type Answer = { id: number; ms: number; chunk?: ChunkData; meshes?: { s: number; mesh: SectionMesh }[]; far?: SectionMesh }
let earth: Earth
const scope = self as unknown as { onmessage: (e: MessageEvent<Job>) => void; postMessage(m: Answer, t: ArrayBufferLike[]): void }
const buffers = (m: SectionMesh) => [m.solid, m.water].flatMap(x => x ? [x.a.buffer, x.b.buffer] : [])
scope.onmessage = ({ data: j }) => {
  const t = performance.now(), ms = () => performance.now() - t
  if (j.kind === 'earth') { earth = new Earth(j.data, j.rivers); scope.postMessage({ id: j.id, ms: ms() }, []) }
  else if (j.kind === 'chunk') { const chunk = generate(earth, j.cx, j.cz); scope.postMessage({ id: j.id, ms: ms(), chunk }, chunk.sections.flatMap(s => typeof s === 'number' ? [] : [s.buffer])) }
  else if (j.kind === 'mesh') { const meshes = j.parts.map(p => ({ s: p.s, mesh: meshSection(p.blocks, p.tops, p.s) })); scope.postMessage({ id: j.id, ms: ms(), meshes }, meshes.flatMap(m => buffers(m.mesh))) }
  else { const far = meshFar(earth, j.x, j.z, j.step, j.n); scope.postMessage({ id: j.id, ms: ms(), far }, buffers(far)) }
}
