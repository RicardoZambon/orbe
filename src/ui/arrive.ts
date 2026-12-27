import { Unpacker, type Grid } from '../world/pack.ts'
import UnpackWorker from '../world/unpack.ts?worker&inline'
/** Collects the parts of the Earth from the page while it still loads. */
export function arrive(onShare: (share: number) => void): Promise<Grid> {
  return new Promise((ok, no) => {
    const part = (i: number) => document.getElementById(`earth${i}`); let at = 0, count = 0, size = 0
    let give: (b: Uint8Array) => void = () => {}, early: Uint8Array[] = [], sent: Uint8Array[] = [], works = false
    const here = () => { works = false; const u = new Unpacker(size); give = b => { const g = u.feed(b); if (g) ok(g) }; for (const b of sent) give(b); sent = [] }
    const begin = () => {
      let w: Worker; try { w = new UnpackWorker() } catch { here(); return }
      give = b => { sent.push(b); w.postMessage(b) }
      w.onmessage = (e: MessageEvent<Grid | 0>) => { if (e.data === 0) { works = true; return } ok(e.data); w.terminate() }
      // Some browsers start no worker for a page from disk. Then the page reads the data itself.
      w.onerror = e => { if (works) { no(new Error(e.message)); return } w.terminate(); here() }; w.postMessage(size)
    }
    const look = () => {
      if (!count) { const f = part(0); if (f) { count = Number(f.dataset.parts); size = Number(f.dataset.size); begin(); for (const b of early) give(b); early = [] } }
      // A part is whole when the next one has started.
      const stop = performance.now() + 12
      while (count && at < count && part(at + 1) && performance.now() < stop) { const el = part(at)!; give(Uint8Array.from(atob(el.textContent!), c => c.charCodeAt(0))); el.textContent = ''; at++; onShare(at / count) }
      if (count && at >= count) return
      if (document.readyState !== 'loading' && !part(at + 1)) { no(new Error('incomplete')); return }
      setTimeout(look, part(at + 1) ? 0 : 60)
    }
    look()
  })
}
