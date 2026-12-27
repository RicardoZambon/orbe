import { Unpacker, type Grid } from './pack.ts'
/** Reads the Earth in the background while the parts arrive. */
const scope = self as unknown as { onmessage: (e: MessageEvent<number | Uint8Array>) => void; postMessage(g: Grid | 0, t?: ArrayBufferLike[]): void }
let u: Unpacker | null = null
scope.onmessage = e => { if (typeof e.data === 'number') { u = new Unpacker(e.data); scope.postMessage(0); return } const g = u!.feed(e.data); if (g) scope.postMessage(g, [g.h, g.cls, g.mix, g.rough, g.id, g.levels].map(v => v.buffer)) }
