import { describe, expect, it } from 'vitest'
import { KITS } from '../src/game/kits.ts'
import { fromLink, LINK_MOST, toLink } from '../src/game/link.ts'
import { allCells, kitOf, readKit, writeKit } from '../src/game/model.ts'
import { M, WATER } from '../src/world/blocks.ts'
const list = (k: Parameters<typeof allCells>[0]) => allCells(k).map(String).sort()
describe('a building in a link', () => {
  it('comes back the same, and is short', async () => { for (const k of KITS) { const t = await toLink(k); expect(t, k.id).not.toBeNull(); expect(t!.length).toBeLessThanOrEqual(LINK_MOST); expect(t).toMatch(/^[\w-]+$/); const b = await fromLink(t!, 'own1'); expect(b!.size).toEqual(k.size); expect(list(b!)).toEqual(list(k)); expect(readKit(writeKit(b!), 'own1')).not.toBeNull() } })
  it('keeps the name and water', async () => { const k = kitOf({ size: [1, 1, 2], steps: [{ name: { pt: '', en: '' }, cells: [[0, 0, 0, WATER], [0, 0, 1, M.brick!]] }] }, 'own2', 'Praça da Fé'); const b = await fromLink((await toLink(k))!, 'x'); expect(b!.name.pt).toBe('Praça da Fé'); expect(list(b!)).toEqual(list(k)) })
  it('says no to what is too large', async () => { const cells = Array.from({ length: 40000 }, (_, i) => [i % 40, Math.floor(i / 1600), Math.floor(i / 40) % 40, 40 + Math.floor(Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1 * 16)] as const); expect(await toLink(kitOf({ size: [40, 25, 40], steps: [{ name: { pt: '', en: '' }, cells: cells.map(c => [...c] as const) }] }, 'a', 'b'))).toBeNull() })
  it('refuses broken text', async () => {
    const t = (await toLink(KITS[0]!))!; for (const bad of ['', 'abc', '<b>', t.slice(0, 40), t.slice(0, -9), 'A'.repeat(50000)]) expect(await fromLink(bad, 'x')).toBeNull()
    for (let i = 0; i < 120; i++) { const at = i * 13 % t.length, r = await fromLink(t.slice(0, at) + (t[at] === 'A' ? 'B' : 'A') + t.slice(at + 1), 'x'); if (r) expect(readKit(writeKit(r), 'x')).not.toBeNull() }
  })
})
