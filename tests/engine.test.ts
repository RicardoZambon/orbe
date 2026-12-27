import { describe, expect, it } from 'vitest'
import { DEEDS, EVENTS, GOALS, INDEX, INFO, METRICS, N, PROGRAMMES, act, answer, canDo, canStart, clamp, energyUse, figure, flows, gdp, interestRate, load, met, newGame, perHead, pop, relation, reply, save, setBudget, start, sumOf, targets, tick, tie, tieCauses, valueOf, worldNow, type World } from '../src/engine/index.ts'

const run = (w: World, months: number, answerWith = 0) => {
  for (let k = 0; k < months; k++) { while (w.player?.pending.length) if (!reply(w, answerWith)) reply(w, EVENTS[w.player.pending[0]!.id]!.options.length - 1); if (!tick(w)) break }
  return w
}
const BRA = INDEX.BRA!, JPN = INDEX.JPN!, NGA = INDEX.NGA!

describe('starting world', () => {
  const w = newGame(1, null)
  it('has all UN members and observers with own figures', () => { expect(N).toBe(196); expect(new Set(INFO.map(c => c.iso2)).size).toBe(196) })
  it('starts at the published figures', () => {
    for (let i = 0; i < N; i++) {
      expect(gdp(w.c[i]!)).toBeCloseTo(figure(i, 'gdp').value, 6)
      expect(pop(w.c[i]!)).toBeCloseTo(figure(i, 'pop').value, 6)
    }
  })
  it('starts with the published budget balance', () => {
    for (const i of [BRA, JPN, NGA, INDEX.NOR!, INDEX.SAU!]) expect(valueOf(w, i, 'balance'), INFO[i]!.iso3).toBeCloseTo(figure(i, 'revenue').value - figure(i, 'expense').value, 0)
  })
  it('gives different problems to different countries', () => {
    expect(w.c[NGA]!.hunger).toBeGreaterThan(w.c[BRA]!.hunger * 5)
    expect(w.c[JPN]!.old / pop(w.c[JPN]!)).toBeGreaterThan(0.25)
    expect(w.c[JPN]!.fuelCap).toBeLessThan(w.c[JPN]!.fossil * 0.1)
    expect(w.c[NGA]!.fuelCap).toBeGreaterThan(w.c[NGA]!.fossil)
  })
})

describe('causes', () => {
  it('add up to the value that the engine uses', () => {
    const w = run(newGame(3, null), 30)
    for (let i = 0; i < N; i++) {
      for (const m of METRICS) expect(w.why[i]![m]!.every(c => Number.isFinite(c[1]))).toBe(true)
      expect(valueOf(w, i, 'inflation')).toBeCloseTo(w.c[i]!.inflation, 9)
    }
  })
  it('explain the change of output', () => {
    const w = run(newGame(3, null), 20), before = gdp(w.c[BRA]!)
    tick(w)
    expect(Math.log(gdp(w.c[BRA]!) / before) * 1200).toBeCloseTo(valueOf(w, BRA, 'growth'), 1)
  })
})

describe('sums of the world', () => {
  const w = run(newGame(9, null), 48)
  it('exports equal imports, apart from world stocks', () => {
    const x = w.c.reduce((s, c) => s + c.exports, 0), y = w.c.reduce((s, c) => s + c.imports, 0), net = w.c.reduce((s, c) => s + c.net, 0)
    expect(Math.abs(x - y - net) / x).toBeLessThan(1e-9)
  })
  it('people who leave equal people who arrive', () => expect(Math.abs(w.c.reduce((s, c) => s + c.moved, 0))).toBeLessThan(1e-9))
  it('trade flows of a country match its totals', () => {
    const f = flows(w, BRA), buys = f.buys.reduce((s, x) => s + x.v, 0)
    expect(buys).toBeGreaterThan(50); expect(buys).toBeLessThan(w.c[BRA]!.imports * 1.05)
  })
})

describe('determinism and saving', () => {
  it('gives the same world for the same seed', () => expect(save(run(newGame(42, null), 60))).toBe(save(run(newGame(42, null), 60))))
  it('gives another world for another seed', () => expect(save(run(newGame(1, null), 24))).not.toBe(save(run(newGame(2, null), 24))))
  it('goes on in the same way after saving and loading, with two worlds in memory', () => {
    const a = run(newGame(7, { i: BRA, goal: 'clean', years: 10 }), 40), b = load(save(a))
    run(newGame(8, null), 5)
    run(a, 30); run(b, 30)
    expect(save(b)).toBe(save(a))
  })
  it('refuses other files', () => { expect(() => load('{}')).toThrow(); expect(() => load('x')).toThrow() })
})

describe('orders', () => {
  it('move the budget slowly and inside limits', () => {
    const w = newGame(1, { i: BRA, goal: 'prosperity', years: 10 }), c = w.c[BRA]!, tax = c.tax
    setBudget(c, BRA, 'tax', 99)
    expect(c.taxGoal).toBeCloseTo(tax + 14, 6)
    tick(w); expect(c.tax - tax).toBeCloseTo(0.15, 6)
  })
  it('programmes cost capital and money, take time and then work', () => {
    const w = newGame(1, { i: NGA, goal: 'hunger', years: 10 }), c = w.c[NGA]!, before = c.capital
    expect(start(w, NGA, 'meals')).toBe(true); expect(c.capital).toBeLessThan(before)
    expect(canStart(w, NGA, 'meals').why).toBe('running')
    run(w, 1); expect(sumOf(w.why[NGA]!.balance!.filter(x => x[0] === 'building'))).toBeLessThan(0)
    run(w, 11); expect(c.level.meals).toBe(1)
  })
  it('all programmes can be judged for all countries', () => {
    const w = newGame(1, null)
    for (let i = 0; i < N; i++) for (const p of PROGRAMMES) expect(Number.isFinite(canStart(w, i, p.id).cost)).toBe(true)
  })
  it('a refused offer shows a sum below zero', () => {
    const w = newGame(1, null); w.c[INDEX.USA!]!.capital = 90
    const k = canDo(w, INDEX.USA!, INDEX.IRN!, 'deal')
    expect(k.ok).toBe(false); expect(sumOf(answer(w, INDEX.USA!, INDEX.IRN!, 'deal'))).toBeLessThan(0)
  })
  it('sanctions cut trade between the pair and hurt both', () => {
    const a = newGame(4, null), b = newGame(4, null), CHL = INDEX.CHL!
    Object.assign(tie(b, BRA, CHL), { sanction: 1, tension: 60, rest: 70 }); Object.assign(tie(a, BRA, CHL), { tension: 60, rest: 70 })
    run(a, 12); run(b, 12)
    const to = (w: World) => flows(w, BRA).sells.find(x => x.i === CHL)!.v
    expect(to(b)).toBeLessThan(to(a) * 0.6); expect(b.c[CHL]!.blocked).toBeGreaterThan(0)
  })
  it('aid lowers hunger', () => {
    const a = newGame(4, null), b = newGame(4, null)
    b.c[JPN]!.capital = 50; expect(act(b, JPN, INDEX.HTI!, 'aid')).toBe(true)
    run(a, 20); run(b, 20)
    expect(b.c[INDEX.HTI!]!.hunger).toBeLessThan(a.c[INDEX.HTI!]!.hunger)
  })
  it('relation causes and all deeds are defined for any pair', () => {
    const w = newGame(1, null)
    for (let k = 0; k < 400; k++) { const i = (k * 37) % N, j = (k * 91 + 5) % N; if (i === j) continue; expect(relation(w, i, j)).toBe(relation(w, j, i)); expect(tieCauses(w, i, j).length).toBeGreaterThan(0); for (const d of DEEDS) canDo(w, i, j, d) }
  })
})

describe('chains', () => {
  it('a world food shortage raises prices and lowers support where food is bought', () => {
    const a = newGame(11, null), b = newGame(11, null); b.food.stock = 1.8
    run(a, 9); run(b, 9)
    expect(b.food.price).toBeGreaterThan(a.food.price * 1.2)
    const buyers = ['EGY', 'JPN', 'DZA', 'BGD', 'SAU', 'KOR', 'YEM', 'IRQ', 'HTI', 'GBR'].map(x => INDEX[x]!)
    const mean = (w: World, m: 'food' | 'support') => buyers.reduce((s, i) => s + valueOf(w, i, m), 0) / buyers.length
    expect(mean(b, 'food')).toBeGreaterThan(mean(a, 'food') + 10)
    expect(mean(b, 'support')).toBeLessThan(mean(a, 'support') - 1)
  })
  it('a high fuel price helps sellers and hurts buyers', () => {
    const a = newGame(11, null), b = newGame(11, null); b.fuel.stock = 1.2
    run(a, 8); run(b, 8)
    const cause = (id: string, m: 'growth' | 'balance', key: string) => sumOf(b.why[INDEX[id]!]![m]!.filter(c => c[0] === key)) - sumOf(a.why[INDEX[id]!]![m]!.filter(c => c[0] === key))
    expect(cause('SAU', 'balance', 'fuelTax')).toBeGreaterThan(1); expect(cause('SAU', 'growth', 'fuel')).toBeGreaterThan(0.5); expect(cause('JPN', 'growth', 'fuel')).toBeLessThan(-0.2)
  })
  it('interest follows debt', () => { const w = newGame(1, null), c = w.c[BRA]!, r = interestRate(c, BRA); c.debt *= 1.5; expect(interestRate(c, BRA)).toBeGreaterThan(r) })
})

describe('goals and end', () => {
  it('no goal is already met at the start, for any country', () => {
    const w = newGame(1, null)
    for (let i = 0; i < N; i++) for (const g of GOALS) for (const y of [10, 20, 30]) expect(targets(w, i, g, y).every(met), INFO[i]!.iso3 + g).toBe(false)
  })
  it('ends at the end of the term, or earlier when support is gone', () => {
    const w = run(newGame(5, { i: JPN, goal: 'prosperity', years: 10 }), 200)
    expect(w.player!.result).not.toBe(''); expect(w.m).toBeLessThanOrEqual(120)
    const v = newGame(5, { i: JPN, goal: 'prosperity', years: 10 }); setBudget(v.c[JPN]!, JPN, 'tax', 99); setBudget(v.c[JPN]!, JPN, 'social', 0); setBudget(v.c[JPN]!, JPN, 'health', 0)
    run(v, 120, 2); expect(v.player!.result).toBe('fallen')
  })
  it('stops for an open question', () => {
    const w = newGame(5, { i: BRA, goal: 'clean', years: 10 }); w.player!.pending.push({ id: 'strike', m: 0, p: { support: 20 } })
    expect(tick(w)).toBe(false); expect(reply(w, 0)).toBe(true); expect(tick(w)).toBe(true)
  })
})

describe('30 years', () => {
  const w = run(newGame(77, null), 360), t = worldNow(w)
  it('stay inside believable limits', () => {
    expect(t.gdp).toBeGreaterThan(118000 * 1.2); expect(t.gdp).toBeLessThan(118000 * 3)
    expect(t.pop).toBeGreaterThan(8800); expect(t.pop).toBeLessThan(10600)
    expect(w.temp).toBeGreaterThan(1.7); expect(w.temp).toBeLessThan(2.6)
    for (let i = 0; i < N; i++) {
      const c = w.c[i]!, id = INFO[i]!.iso3
      expect(c.clean / energyUse(c), id).toBeLessThanOrEqual(1.0001)
      expect(perHead(c) / (INFO[i]!.f.gdp! / INFO[i]!.f.pop! * 1000), id).toBeGreaterThan(0.4)
      expect(perHead(c) / (INFO[i]!.f.gdp! / INFO[i]!.f.pop! * 1000), id).toBeLessThan(8)
      expect(pop(c) / INFO[i]!.f.pop!, id).toBeGreaterThan(0.55); expect(pop(c) / INFO[i]!.f.pop!, id).toBeLessThan(2.6)
      expect(c.debt / gdp(c), id).toBeLessThan(4); expect(clamp(c.support, 0, 100)).toBe(c.support)
    }
  })
})
