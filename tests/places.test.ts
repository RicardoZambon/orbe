import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { distance, Places, type Place } from '../src/game/places.ts'
import { weatherAt } from '../src/game/weather.ts'
import { say, T } from '../src/ui/text.ts'
import { KITS } from '../src/game/kits.ts'
import { MATERIALS } from '../src/world/blocks.ts'
import { xOf, zOf } from '../src/world/geo.ts'
import type { Column } from '../src/world/earth.ts'
import { earth } from './helper.ts'
const places = new Places((JSON.parse(readFileSync('src/data/places.json', 'utf8')) as { places: Place[] }).places)
describe('places', () => {
  it('finds a place in both languages and without accents', () => { expect(places.search('sao paulo')[0]![1]).toBe('São Paulo'); expect(places.search('Japao')[0]![2]).toBe('Japan'); expect(places.search('japan')[0]![1]).toBe('Japão') })
  it('returns nothing for empty or unknown text', () => { expect(places.search('  ')).toEqual([]); expect(places.search('xqzzy')).toEqual([]) })
  it('measures real distances, also across the edge of the map', () => { expect(distance(-22.9, -43.2, -23.55, -46.63)).toBeGreaterThan(330); expect(distance(-22.9, -43.2, -23.55, -46.63)).toBeLessThan(380); expect(distance(0, 179.5, 0, -179.5)).toBeLessThan(120) })
})
describe('weather', () => {
  const share = (lat: number, lon: number, day: number, what: 'rain' | 'snow') => { const x = Math.floor(xOf(lon)), z = Math.floor(zOf(lat)), c = earth.column(x, z, {} as Column); let n = 0; for (let h = 0; h < 3000; h += 3) if (weatherAt(c, x, z, h, day)[what] > 0) n++; return n / 1000 }
  it('rains often in the Amazon and almost never in the Sahara', () => { expect(share(-3.2, -60.5, 100, 'rain')).toBeGreaterThan(0.2); expect(share(25, 3, 100, 'rain')).toBeLessThan(0.08) })
  it('snows in Moscow in January and not in July', () => { expect(share(55.7, 37.6, 15, 'snow')).toBeGreaterThan(0.1); expect(share(55.7, 37.6, 197, 'snow')).toBe(0) })
})
describe('texts', () => {
  it('has every text in both languages, with the same values inside', () => { const marks = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort(); for (const [k, v] of Object.entries(T)) { expect(v, k).toHaveLength(2); expect(v[0].trim() && v[1].trim(), k).toBeTruthy(); expect(marks(v[0]), k).toEqual(marks(v[1])) } })
  it('fills in values', () => { expect(say('pt', 'pieces', { n: 3, s: 2 })).toBe('3 peças, 2 passos') })
  it('names every kit, step and material in both languages', () => { for (const k of KITS) for (const n of [k.name, ...k.steps.map(s => s.name)]) expect(n && n.pt && n.en, k.id).toBeTruthy(); for (const m of MATERIALS) expect(m && (m as unknown as { pt: string; en: string }).pt && (m as unknown as { en: string }).en).toBeTruthy() })
})
