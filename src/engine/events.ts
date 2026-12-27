import { INFO, N, key } from './data.ts'
import { P } from './params.ts'
import { rnd } from './rng.ts'
import { BASE, clamp, gdp, pop, tie } from './state.ts'
import { drag, foodPrice, mood, onEvent, tell } from './step.ts'
import type { Country, World } from './types.ts'

export type Option = {
  id: string
  /** Percent of yearly output, added to the debt, and political capital. */
  cost: number; capital: number
  apply: (c: Country, p: Record<string, number>, w: World, i: number) => void
}
export type EventDef = { id: string; tone: -1 | 1; options: Option[] }
const opt = (id: string, cost: number, capital: number, apply: Option['apply']): Option => ({ id, cost, capital, apply })

/** Events only describe what the simulation did. Each answer has a price, also the answer "do nothing". */
export const EVENTS: Record<string, EventDef> = Object.fromEntries(([
  { id: 'drought', tone: -1, options: [
    opt('importFood', 0.35, 0, c => { c.harvest = Math.min(1, c.harvest + 0.09); mood(c, 'help', 3) }),
    opt('helpFarmers', 0.2, 3, c => { c.harvest = Math.min(1, c.harvest + 0.03); c.foodCap *= 1.008; mood(c, 'help', 2) }),
    opt('wait', 0, 0, c => mood(c, 'noHelp', -5)),
  ] },
  { id: 'storm', tone: -1, options: [
    opt('rebuildBetter', 0.6, 4, c => { drag(c, 'rebuild', 1.9); mood(c, 'help', 5) }),
    opt('rebuildFast', 0.25, 0, c => { drag(c, 'rebuild', 0.8); mood(c, 'help', 2) }),
    opt('wait', 0, 0, c => mood(c, 'noHelp', -7)),
  ] },
  { id: 'foodPrices', tone: -1, options: [
    opt('foodVouchers', 0.4, 2, c => { mood(c, 'help', 5); c.hunger *= 0.95 }),
    opt('exportBan', 0, 5, (c, _p, w, i) => { mood(c, 'help', 3); c.push -= 0.004; for (const k in w.ties) { const [a, b] = k.split('_').map(Number); if (a === i || b === i) w.ties[k]!.goodwill -= 2 } }),
    opt('wait', 0, 0, c => mood(c, 'noHelp', -3)),
  ] },
  { id: 'fuelPrices', tone: -1, options: [
    opt('priceCap', 0.7, 0, c => mood(c, 'help', 7)),
    opt('saveEnergy', 0.1, 6, c => { c.efficiency *= 0.985; mood(c, 'effort', -1) }),
    opt('wait', 0, 0, c => mood(c, 'noHelp', -4)),
  ] },
  { id: 'fuelWindfall', tone: 1, options: [
    opt('payDebt', -0.6, 0, () => {}),
    opt('buildClean', 0, 3, (c, _p, w) => { c.clean += gdp(c) * 0.007 / (P.cleanPrice * w.cleanCost) }),
    opt('shareOut', 0, 0, c => mood(c, 'gift', 7)),
  ] },
  { id: 'strike', tone: -1, options: [
    opt('raisePay', 0.5, 0, c => { mood(c, 'help', 9); c.goal.social = Math.min(c.goal.social + 0.4, 45) }),
    opt('negotiate', 0.1, 9, c => mood(c, 'talk', 7)),
    opt('holdFirm', 0, 0, c => { mood(c, 'noHelp', -4); c.push -= 0.012; c.stability -= 2 }),
  ] },
  { id: 'debtAlarm', tone: -1, options: [
    opt('plan', 0, 12, (c, _p, _w, i) => { c.taxGoal = Math.min(c.taxGoal + 1.2, BASE[i]!.tax + 14); c.goal.social = Math.max(0, c.goal.social - 0.8); mood(c, 'cuts', -4) }),
    opt('sellAssets', -1.8, 6, c => { drag(c, 'assets', -0.6); mood(c, 'cuts', -5) }),
    opt('wait', 0, 0, c => { c.stability -= 2.5 }),
  ] },
  { id: 'refugees', tone: -1, options: [
    opt('welcome', 0.3, 5, (c, p) => { c.work += p.people! * 0.6; c.young += p.people! * 0.4; mood(c, 'arrivals', -3); goodwillAll(c, 1) }),
    opt('camps', 0.15, 0, c => mood(c, 'arrivals', -1)),
    opt('closeBorder', 0, 3, c => { goodwillAll(c, -1) }),
  ] },
  { id: 'incident', tone: -1, options: [
    opt('hotline', 0, 6, (_c, p, w, i) => { const t = tie(w, i, p.with!); t.tension -= 18; t.talked = w.m }),
    opt('protest', 0, 0, (c, p, w, i) => { tie(w, i, p.with!).tension -= 4; mood(c, 'firm', 1) }),
    opt('showForce', 0.15, 0, (c, p, w, i) => { tie(w, i, p.with!).tension += 7; mood(c, 'firm', 5) }),
  ] },
] as EventDef[]).map(e => [e.id, e]))
let current: { w: World; i: number } | null = null
function goodwillAll(_c: Country, v: number) {
  if (!current) return
  const { w, i } = current
  for (let j = 0; j < N; j++) if (j !== i && INFO[j]!.region === INFO[i]!.region) tie(w, i, j).goodwill += v * 4
}
export function choose(w: World, i: number, id: string, p: Record<string, number>, n: number): boolean {
  const o = EVENTS[id]!.options[n]!, c = w.c[i]!
  if (c.capital < o.capital) return false
  c.capital -= o.capital; c.debt = Math.max(0, c.debt + o.cost / 100 * gdp(c))
  current = { w, i }; o.apply(c, p, w, i); current = null
  return true
}
/** Months before the same event can return to the player. */
const REST: Record<string, number> = { drought: 8, storm: 5, foodPrices: 14, fuelPrices: 14, fuelWindfall: 20, strike: 10, debtAlarm: 24, refugees: 18, incident: 5 }
onEvent((w, i, id, p) => {
  const me = w.player
  if (me?.i === i) {
    if (w.m - (me.seen[id] ?? -99) < REST[id]! || me.pending.length > 2) return
    me.seen[id] = w.m; me.pending.push({ id, m: w.m, p }); tell(w, id, i, EVENTS[id]!.tone, p)
    return
  }
  if (id === 'drought' ? p.loss! >= 15 && gdp(w.c[i]!) > 150 : id === 'storm' ? p.loss! >= 3 && gdp(w.c[i]!) > 5 : false) tell(w, id, i, -1, p)
  const list = EVENTS[id]!.options, at = Math.floor(rnd(w) * (w.c[i]!.debt / gdp(w.c[i]!) > 1.3 ? 3.4 : 2.3))
  if (!choose(w, i, id, p, Math.min(at, list.length - 1))) choose(w, i, id, p, list.length - 1)
})

/** Slow conditions that turn into an event. Checked for every country, with a memory in `mood`. */
export function conditions(w: World, fire: (i: number, id: string, p: Record<string, number>) => void) {
  for (let i = 0; i < N; i++) {
    const c = w.c[i]!, me = w.player?.i === i
    // Other governments look twice a year. The player is asked as soon as it happens.
    if (!me && (w.m + i) % 6) continue
    const eat = foodPrice(w, i) - c.foodLag, fuel = w.fuel.price / w.fuel.usual
    if (eat > 11) fire(i, 'foodPrices', { rise: Math.round(foodPrice(w, i)) })
    if (fuel > 1.22) {
      if (c.fuelCap < c.fossil) fire(i, 'fuelPrices', { rise: Math.round((fuel - 1) * 100) })
      else if (c.fuelCap > c.fossil * 1.5 && c.fuelCap * P.fuelValue / gdp(c) > 0.06) fire(i, 'fuelWindfall', { rise: Math.round((fuel - 1) * 100) })
    }
    if (c.support < 31) fire(i, 'strike', { support: Math.round(c.support) })
    const debt = c.debt / gdp(c) * 100
    if (debt > Math.max(95, BASE[i]!.debt + 28)) fire(i, 'debtAlarm', { debt: Math.round(debt) })
    if (me) for (const k in w.ties) if (w.ties[k]!.war > 2) for (const x of k.split('_').map(Number)) {
      if (x !== i && INFO[x]!.region === INFO[i]!.region && !w.ties[key(x, i)]?.war) { fire(i, 'refugees', { from: x, people: +clamp(pop(w.c[x]!) * 0.004, 0.001, pop(c) * 0.01).toFixed(3) }); break }
    }
  }
}
