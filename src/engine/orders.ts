import { DEPEND, INFO, N, SAME_MARKET, key } from './data.ts'
import { P, PROGRAMME, PROGRAMMES } from './params.ts'
import { BASE, clamp, energyUse, gdp, lv, pop, relation, sanctionBit, tie } from './state.ts'
import { foodMade, event, foodNeed, forgetNear, perHead, tell } from './step.ts'
import { LINES, type Cause, type Country, type Line, type World } from './types.ts'

/** Every order is used by the player and by the computer in the same way. */
export type Check = { ok: boolean; why?: string; capital: number; cost: number; chance?: Cause[] }
const no = (why: string, capital = 0, cost = 0, chance?: Cause[]): Check => ({ ok: false, why, capital, cost, ...(chance ? { chance } : {}) })

export const LIMIT: Record<Line, number> = { health: 6, education: 5, social: 10, infra: 6, research: 3, energy: 4, food: 3, defence: 5 }
export function setBudget(c: Country, i: number, line: Line | 'tax', value: number) {
  const b = BASE[i]!
  if (line === 'tax') c.taxGoal = clamp(value, Math.max(2, b.tax - 10), b.tax + 14)
  else c.goal[line] = clamp(value, Math.max(0, b.spend[line] - LIMIT[line]), b.spend[line] + LIMIT[line])
}

/** Price of the next level in percent of output. Later levels cost more. */
export const programmeCost = (c: Country, id: string) => PROGRAMME[id]!.cost * (1 + 0.35 * lv(c, id))
export function canStart(w: World, i: number, id: string): Check {
  const c = w.c[i]!, p = PROGRAMME[id]!, cost = programmeCost(c, id) / 100 * gdp(c), capital = p.capital
  if (c.building.some(b => b.id === id)) return no('running', capital, cost)
  if (lv(c, id) >= p.max) return no('finished', capital, cost)
  if (id === 'field' && BASE[i]!.fuelCap < 0.05 * c.fossil) return no('noFuel', capital, cost)
  if (id === 'firm' && c.clean / energyUse(c) > 0.93) return no('clean', capital, cost)
  if (c.building.length >= 4) return no('busy', capital, cost)
  if (c.capital < capital) return no('capital', capital, cost)
  return { ok: true, capital, cost }
}
export function start(w: World, i: number, id: string): boolean {
  const k = canStart(w, i, id), c = w.c[i]!
  if (!k.ok) return false
  c.capital -= k.capital
  c.building.push({ id, left: PROGRAMME[id]!.months, cost: programmeCost(c, id) })
  return true
}

export type Deed = 'deal' | 'pact' | 'aid' | 'sanction' | 'lift' | 'talks' | 'mediate'
export const DEEDS: Deed[] = ['deal', 'pact', 'aid', 'talks', 'mediate', 'sanction', 'lift']
const CAPITAL: Record<Deed, number> = { deal: 12, pact: 9, aid: 5, sanction: 8, lift: 3, talks: 7, mediate: 10 }
export const aidYears = 2
/** Yearly price of an aid promise: a share of the giver's output, never more than the hungry need. */
export const aidCost = (w: World, i: number, j: number) => Math.min(gdp(w.c[i]!) * 0.0012, Math.max(0.01, pop(w.c[j]!) * w.c[j]!.hunger / 100 * 0.25))

/** What the other government thinks of an offer. A sum of 0 or more means yes. */
export function answer(w: World, i: number, j: number, deed: Deed): Cause[] {
  const o = w.c[j]!, r = relation(w, i, j), out: Cause[] = [['relation', r - (deed === 'deal' ? 24 : 12)]]
  if (deed === 'deal') {
    out.push(['market', clamp(120 * DEPEND[j * N + i]!, 0, 18)])
    out.push(['caution', o.support < 38 ? -10 : 0])
  } else if (deed === 'pact') {
    out.push(['technology', clamp(6 * Math.log(perHead(w.c[i]!) / perHead(o)), -6, 14)])
    out.push(['fuelSeller', o.fuelCap > 1.6 * o.fossil ? -8 : 3])
  }
  return out.filter(c => c[1] !== 0)
}
export function canDo(w: World, i: number, j: number, deed: Deed): Check {
  const c = w.c[i]!, capital = CAPITAL[deed], t = w.ties[key(i, j)], bit = sanctionBit(i, j)
  if (i === j) return no('self')
  let cost = 0, chance: Cause[] | undefined
  if (t?.war && deed !== 'talks') return no('war', capital)
  if (deed === 'deal') {
    if (SAME_MARKET[i * N + j]) return no('sameMarket', capital)
    if (t?.deal) return no('done', capital)
    if (t?.sanction) return no('sanctioned', capital)
    chance = answer(w, i, j, deed)
  } else if (deed === 'pact') {
    if (t?.pact) return no('done', capital)
    if (t?.sanction) return no('sanctioned', capital)
    cost = Math.min(gdp(c), gdp(w.c[j]!)) * 0.001; chance = answer(w, i, j, deed)
  } else if (deed === 'aid') {
    if (c.aid.some(a => a.to === j)) return no('done', capital)
    if (w.c[j]!.hunger < 4) return no('noNeed', capital)
    if (c.aid.length >= 8) return no('busy', capital)
    cost = aidCost(w, i, j)
  } else if (deed === 'sanction') {
    if (t && t.sanction & bit) return no('done', capital)
    if (relation(w, i, j) > 25) return no('friend', capital)
  } else if (deed === 'lift') {
    if (!t || !(t.sanction & bit)) return no('none', capital)
  } else if (deed === 'talks') {
    if (!t || t.tension < 8) return no('calm', capital)
    if (w.m - t.talked < 6) return no('soon', capital)
  } else {
    if (!mediations(w, i, j).length) return no('noDispute', capital)
  }
  if (c.capital < capital) return no('capital', capital, cost, chance)
  if (chance && chance.reduce((s, x) => s + x[1], 0) < 0) return no('refused', capital, cost, chance)
  return { ok: true, capital, cost, ...(chance ? { chance } : {}) }
}
/** Disputes of `j` with a third country where both sides accept `i` as a mediator. */
export function mediations(w: World, i: number, j: number): number[] {
  const out: number[] = []
  if (relation(w, i, j) < 0) return out
  for (const k in w.ties) {
    const t = w.ties[k]!; if (t.tension < 25) continue
    const at = k.indexOf('_'), a = +k.slice(0, at), b = +k.slice(at + 1), o = a === j ? b : b === j ? a : -1
    if (o >= 0 && o !== i && relation(w, i, o) >= 0 && w.m - t.talked >= 6) out.push(o)
  }
  return out
}
export function act(w: World, i: number, j: number, deed: Deed): boolean {
  const k = canDo(w, i, j, deed)
  if (!k.ok) return false
  w.c[i]!.capital -= k.capital
  // The computer cannot sign for the player. The player gets an offer and decides.
  if (w.player?.i === j && (deed === 'deal' || deed === 'pact')) { event(w, j, deed === 'deal' ? 'offer' : 'energyOffer', { with: i }); return true }
  settle(w, i, j, deed, k.cost)
  return true
}
/** The effect of a deed that both sides accepted. */
export function settle(w: World, i: number, j: number, deed: Deed, cost: number) {
  const c = w.c[i]!, t = tie(w, i, j), bit = sanctionBit(i, j)
  forgetNear(w)
  if (deed === 'deal') { t.deal = 1; tell(w, 'deal', i, 1, { with: j }) }
  else if (deed === 'pact') {
    t.pact = 1; c.debt += cost; w.c[j]!.debt += cost
    // Shared projects: both sides gain clean supply at once worth more than they paid.
    for (const x of [i, j]) { const o = w.c[x]!; o.clean = Math.min(o.clean + cost * 1.6 / (P.cleanPrice * w.cleanCost), energyUse(o)) }
    tell(w, 'pact', i, 1, { with: j })
  } else if (deed === 'aid') { c.aid.push({ to: j, left: aidYears * 12, cost }); tell(w, 'aid', i, 1, { with: j }) }
  else if (deed === 'sanction') { t.sanction |= bit; t.deal = 0; t.pact = 0; t.tension = Math.min(100, t.tension + 8); tell(w, 'sanction', i, -1, { with: j }) }
  else if (deed === 'lift') { t.sanction &= ~bit; t.goodwill += 8; tell(w, 'lift', i, 1, { with: j }) }
  else if (deed === 'talks') calm(w, i, j, 16)
  else { const o = mediations(w, i, j)[0]!; calm(w, j, o, 14); c.mediated++; tie(w, i, j).goodwill += 5; tie(w, i, o).goodwill += 5; tell(w, 'mediate', i, 1, { with: j, other: o }) }
}
function calm(w: World, a: number, b: number, by: number) {
  const t = tie(w, a, b)
  t.talked = w.m; t.tension = Math.max(0, t.tension - by); t.goodwill += 5; t.rest = Math.max(0, t.rest - 2)
  if (t.war > 4) { t.war = 0; t.tension = 62; tell(w, 'peace', a, 1, { with: b }) }
}

/** How useful a programme is now, from 0 to about 10. Used by the computer and by the advisor. */
export function useful(w: World, i: number, id: string): number {
  const c = w.c[i]!, b = BASE[i]!, share = c.clean / energyUse(c), fuelBuy = (c.fossil - c.fuelCap) * P.fuelValue / gdp(c)
  const poor = clamp(1 - Math.log(perHead(c) / 1000) / Math.log(60), 0, 1), out = clamp(1 - foodMade(w, i) / foodNeed(w, i), 0, 1)
  switch (id) {
    case 'grid': return 6 * (1 - share) * (b.bias > 0.6 ? 1 : 0.8) + 40 * Math.max(0, fuelBuy)
    case 'firm': return 3.5 * (1 - share) + 30 * Math.max(0, fuelBuy)
    case 'efficiency': return 3 + 60 * Math.max(0, fuelBuy)
    case 'carbon': return c.support > 52 ? 2.5 * (1 - share) + (perHead(c) > 20000 ? 1.5 : 0) : 0
    case 'field': return b.fuelCap > c.fossil ? 2.5 + 2 * (w.fuel.price - 1) : fuelBuy > 0.02 ? 2 : 0.5
    case 'irrigation': return 5 * poor + 3 * out + (c.harvest < 0.93 ? 1.5 : 0)
    case 'reserve': return 2 + 3 * out + (w.food.price > 1.15 ? 2 : 0)
    case 'meals': return Math.min(7, c.hunger * 0.35)
    case 'clinics': return 3 + 2.5 * poor + (c.old / pop(c) > b.oldShare * 1.1 ? 1.5 : 0) - 2 * lv(c, id)
    case 'teachers': return 3 + 3.5 * poor - 1.5 * lv(c, id)
    case 'childcare': return c.young / pop(c) < 0.2 ? 4.5 : 1
    case 'doors': return c.workers < 0 && c.support > 48 ? 4 : 0.5
    case 'ports': return 3.5 + 1.5 * poor - lv(c, id)
    case 'taxes': return (b.tax + b.fuelTax < 22 ? 5 : 2.5) + (c.debt / gdp(c) > 0.8 ? 1 : 0)
    case 'courts': return 6 * (1 - c.stability / 100)
    case 'labs': return perHead(c) > 12000 ? 4.5 - lv(c, id) : 2
    case 'shelter': return 2 + 3 * (w.temp - P.temp0) + (gdp(c) < 50 ? 1.5 : 0) + (c.drag.disaster ? 1.5 : 0)
  }
  return 0
}
export const advice = (w: World, i: number) => PROGRAMMES.map(p => ({ id: p.id, score: useful(w, i, p.id), check: canStart(w, i, p.id) }))
  .filter(a => a.check.ok || a.check.why === 'capital').sort((a, b) => b.score - a.score)
export { LINES, INFO }
