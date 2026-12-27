import { describe, expect, it } from 'vitest'
import { emptied } from '../src/game/flood.ts'
import { fromLink, toLink } from '../src/game/link.ts'
import { kitOf, readKit, writeKit } from '../src/game/model.ts'
import { block, M, Shape, turned, WATER } from '../src/world/blocks.ts'
import type { World } from '../src/world/store.ts'
describe('found in the second review', () => {
  it('digs a wide sea bed fast', () => {
    const w = { loaded: () => true, get: (_x: number, y: number) => y > 40 ? 0 : y > 20 ? WATER : 1 } as unknown as World, cells = Array.from({ length: 14400 }, (_, i) => [i % 120, 20, Math.floor(i / 120)] as const), t = performance.now(), out = emptied(w, cells)
    expect(performance.now() - t).toBeLessThan(900); expect(out.filter(c => c[3] === WATER).length).toBeGreaterThanOrEqual(14400)
  })
  it('refuses a pillar with a turn that does not exist', async () => {
    const bad = kitOf({ size: [1, 1, 1], steps: [{ name: { pt: '', en: '' }, cells: [[0, 0, 0, block(M.brick!, Shape.pillar, 5)]] }] }, 'a', 'b')
    expect(await fromLink((await toLink(bad))!, 'x')).toBeNull(); expect(readKit(writeKit(bad), 'x')).toBeNull(); expect(turned(block(M.brick!, Shape.pillar, 5))).toBeGreaterThan(0)
  })
})
