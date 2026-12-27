import { describe, expect, it } from 'vitest'
import { MATERIALS } from '../src/world/blocks.ts'
import { xOf, zOf } from '../src/world/geo.ts'
import { dayOf, MW, REACT, seasonAt, seasonMap, yearAt } from '../src/world/season.ts'
import { earth } from './helper.ts'
describe('seasons', () => {
  const map = seasonMap((x, z) => earth.climate(x, z)), at = (lat: number, lon: number) => { const o = (Math.floor(xOf(lon) / 32) + Math.floor(zOf(lat) / 32) * MW) * 4; return { snow: map[o]! / 255, leaf: map[o + 1]! / 255, dry: map[o + 2]! / 127.5 - 1, north: map[o + 3]! / 255 } }
  it('are opposite in the two halves of the Earth', () => { for (const s of ['spring', 'summer', 'autumn', 'winter'] as const) for (const lat of [50, -35]) expect(seasonAt(dayOf(s, lat), lat)).toBe(s); expect(yearAt(15, 50).winter).toBeGreaterThan(0.9); expect(yearAt(15, -35).winter).toBeLessThan(-0.9); expect(yearAt(293, 50).autumn).toBeGreaterThan(0.9); expect(yearAt(110, -35).autumn).toBeGreaterThan(0.9); expect(Math.abs(yearAt(15, 0).winter)).toBeLessThan(0.05) })
  it('follow the real climate', () => {
    expect(at(55.7, 37.6).snow).toBeGreaterThan(0.5); expect(at(64, 100).snow).toBeGreaterThan(at(52.5, 13.4).snow); expect(at(-3, -60).snow).toBe(0); expect(at(24, 5).snow).toBe(0)
    expect(at(45.5, -73.6).leaf).toBeGreaterThan(0.9); expect(at(-3, -60).leaf).toBe(0); expect(at(-15.8, -47.9).dry).toBeLessThan(-0.5); expect(at(38, 23.8).dry).toBeGreaterThan(0.3); expect(at(-30, -52).north).toBe(0)
  })
  it('knows what to do with every material', () => { expect(REACT.length).toBe(MATERIALS.length); expect(REACT.length).toBeLessThanOrEqual(96) })
})
