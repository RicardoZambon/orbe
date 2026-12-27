import { readFileSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { DEEDS, EVENTS, INDEX, PROGRAMMES, newGame, reply, tick } from '../src/engine/index.ts'
import { T } from '../src/ui/texts.ts'

const source = readdirSync('src/engine').map(f => readFileSync('src/engine/' + f, 'utf8')).join('\n')
const found = (r: RegExp) => [...new Set([...source.matchAll(r)].map(m => m[1]!))]
const missing = (keys: string[]) => keys.filter(k => !T[k]?.[0] || !T[k]?.[1])

describe('texts', () => {
  it('exist for every event, option, programme and deed', () => {
    const e = Object.values(EVENTS)
    expect(missing(e.flatMap(x => ['e.' + x.id, 'et.' + x.id, 'n.' + x.id, ...x.options.flatMap(o => ['o.' + o.id, o.id === 'wait' ? 'od.wait.' + x.id : 'od.' + o.id])]))).toEqual([])
    expect(missing(PROGRAMMES.flatMap(p => ['p.' + p.id, 'd.' + p.id]))).toEqual([])
    expect(missing(DEEDS.map(d => 'a.' + d))).toEqual([])
  })
  it('exist for every short effect and every news item in the engine', () => {
    expect(missing(found(/(?:mood|drag)\(\w[\w.!\[\]]*, '(\w+)'/g).map(k => 'c.' + k))).toEqual([])
    const news = found(/tell\(\w+, '(\w+)'/g); expect(news.length).toBeGreaterThan(5)
    expect(missing(news.map(k => 'n.' + k))).toEqual([])
  })
  it('exist for all causes and news that appear in 15 years', () => {
    const w = newGame(9, { i: INDEX.NGA!, goal: 'hunger', years: 15 }), seen = new Set<string>()
    for (let k = 0; k < 180; k++) {
      while (w.player!.pending.length) if (!reply(w, 1)) reply(w, 2)
      if (!tick(w)) break
      for (const y of w.why) for (const list of Object.values(y)) for (const c of list!) seen.add('c.' + c[0])
      for (const n of w.news) seen.add('n.' + n.key)
    }
    expect(seen.size).toBeGreaterThan(40); expect(missing([...seen])).toEqual([])
  })
  it('use the same values in both languages', () => {
    const slots = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join()
    expect(Object.keys(T).filter(k => slots(T[k]![0]) !== slots(T[k]![1]))).toEqual([])
  })
})
