import { govern } from './ai.ts'
import { INFO, N } from './data.ts'
import { conditions, choose, EVENTS } from './events.ts'
import { P } from './params.ts'
import { BASE, clamp, energyUse, gdp, newWorld, pop } from './state.ts'
import { advance, emissions, event, foodPrice, mood, perHead, sumOf, tell } from './step.ts'
import type { Cause, GoalId, GoalPart, Metric, World } from './types.ts'

export * from './types.ts'
export * from './data.ts'
export * from './params.ts'
export * from './orders.ts'
export { BASE, clamp, energyUse, gdp, lv, newWorld, pop, relation, tie, total, year } from './state.ts'
export { emissions, flows, foodMade, foodNeed, foodNet, foodPrice, fuelMade, fuelNet, interestRate, perHead, sumOf, tieCauses, warsOf } from './step.ts'
export { choose, EVENTS } from './events.ts'

// --- Totals of the world -----------------------------------------------------
export function worldNow(w: World) {
  let g = 0, people = 0, co2 = 0, clean = 0, use = 0, hungry = 0, unhappy = 0, debt = 0
  for (let i = 0; i < N; i++) {
    const c = w.c[i]!, p = pop(c)
    g += gdp(c); people += p; co2 += emissions(c, i); clean += c.clean; use += energyUse(c); hungry += p * c.hunger / 100; unhappy += c.support * p; debt += c.debt
  }
  let wars = 0
  for (const k in w.ties) if (w.ties[k]!.war) wars++
  return { gdp: g, pop: people, co2, clean, share: clean / use * 100, hunger: hungry / people * 100, support: unhappy / people, debt: debt / g * 100, wars }
}

// --- Goals -------------------------------------------------------------------
export const GOALS: GoalId[] = ['prosperity', 'clean', 'influence', 'hunger']
export const TERMS = [10, 20, 30]
/** Targets depend on where the country starts and on the length of the game. */
export function targets(w: World, i: number, goal: GoalId, years: number): GoalPart[] {
  const c = w.c[i]!, b = BASE[i]!, part = (key: string, from: number, to: number, down = false): GoalPart => ({ key, from, to, now: from, down })
  if (goal === 'prosperity') {
    // A third of the recent speed, a fixed part, and more for countries with more distance to cover. Less where the state lives on fuel.
    const f = INFO[i]!.f, trend = clamp(f.growth! - f.popGrowth!, -1, 6), room = Math.max(0, Math.log(65000 / b.perHead))
    const rate = Math.max(0.3, 0.75 + 0.33 * trend + 0.22 * room - Math.min(1.1, 0.09 * b.fuelTax))
    return [part('perHead', b.perHead, b.perHead * Math.pow(1 + rate / 100, years)), part('unemployment', b.unemployment, Math.max(6, b.unemployment * 0.9), true)]
  }
  if (goal === 'clean') {
    const s = c.clean / energyUse(c) * 100, reach = 1 - Math.exp(-years / 17), rich = b.perHead > 12000
    return [part('cleanShare', s, s + (96 - s) * reach * (rich ? 0.92 : 0.7)), part('co2', emissions(c, i), emissions(c, i) * (1 - 0.48 * reach * (rich ? 1.6 : 0.2)), true)]
  }
  if (goal === 'influence') {
    const now = sumOf(w.why[i]!.influence)
    return [part('influence', now, now + 9 + 6.5 * years / 10), part('support', 50, 40)]
  }
  // The world part asks more of large economies. A country without hunger must also share.
  const world = worldNow(w), size = b.gdp / world.gdp, worldGoal = part('worldHunger', world.hunger, world.hunger * Math.pow(0.987 - Math.min(0.008, size * 0.12), years), true)
  return b.hunger > 4 ? [part('hunger', b.hunger, Math.max(2.5, b.hunger * Math.pow(0.966, years)), true), worldGoal] : [part('aid', 0, 0.12 * years), worldGoal]
}
export function goalValue(w: World, i: number, key: string): number {
  const c = w.c[i]!
  switch (key) {
    case 'perHead': return perHead(c)
    case 'unemployment': return c.unemployment
    case 'cleanShare': return c.clean / energyUse(c) * 100
    case 'co2': return emissions(c, i)
    case 'influence': return sumOf(w.why[i]!.influence)
    case 'support': return c.support
    case 'hunger': return c.hunger
    case 'aid': return c.aidGiven / gdp(c) * 100
    default: return worldNow(w).hunger
  }
}
export const met = (g: GoalPart) => g.down ? g.now <= g.to * 1.0001 : g.now >= g.to * 0.9999
export const progress = (g: GoalPart) => met(g) ? 1 : g.to === g.from ? 0 : clamp((g.now - g.from) / (g.to - g.from), 0, 0.99)

// --- Game --------------------------------------------------------------------
export function newGame(seed: number, me: { i: number; goal: GoalId; years: number } | null): World {
  const w = newWorld(seed)
  // Look one month ahead in a copy, so that every value has its causes before the first turn.
  const peek = structuredClone(w); advance(peek); w.why = peek.why
  if (me) w.c[me.i]!.since = 0
  if (me) w.player = { i: me.i, goal: me.goal, years: me.years, target: targets(w, me.i, me.goal, me.years), pending: [], result: '', endM: me.years * 12, seen: {} }
  record(w)
  return w
}

function review(w: World, i: number) {
  const c = w.c[i]!, me = w.player?.i === i
  c.low = c.support < P.crashLine ? c.low + 1 : 0
  const due = w.m > 0 && w.m - c.since >= P.reviewYears * 12
  if (c.low >= P.crashMonths || (due && c.support < P.reviewLine)) {
    c.falls++; w.totals.falls++; tell(w, 'fall', i, -1)
    if (me) { w.player!.result = 'fallen'; w.player!.endM = w.m; return }
    // A new government starts with some trust and goes half of the way back to the old budget.
    const b = BASE[i]!
    c.since = w.m; c.low = 0; c.support = Math.max(c.support, 46); c.capital = 25; c.mood = { newStart: 12 }
    c.taxGoal = (c.taxGoal + b.tax) / 2
    for (const l in c.goal) c.goal[l as 'health'] = (c.goal[l as 'health'] + b.spend[l as 'health']) / 2
  } else if (due) { c.since = w.m; mood(c, 'renewed', 4); if (me) tell(w, 'renewed', i, 1) }
}

const r3 = (v: number) => +v.toPrecision(4)
function record(w: World) {
  const t = worldNow(w), push = (o: Record<string, number[]>, k: string, v: number) => (o[k] ??= []).push(r3(v))
  push(w.world, 'temp', w.temp); push(w.world, 'fuel', w.fuel.price * 100); push(w.world, 'food', w.food.price * 100); push(w.world, 'co2', t.co2 / 1000)
  push(w.world, 'cleanShare', t.share); push(w.world, 'hunger', t.hunger); push(w.world, 'gdp', t.gdp / 1000); push(w.world, 'pop', t.pop / 1000); push(w.world, 'cleanCost', w.cleanCost * 100)
  if (w.player) {
    const i = w.player.i, c = w.c[i]!
    push(w.mine, 'perHead', perHead(c)); push(w.mine, 'gdp', gdp(c)); push(w.mine, 'support', c.support); push(w.mine, 'balance', sumOf(w.why[i]!.balance)); push(w.mine, 'debt', c.debt / gdp(c) * 100)
    push(w.mine, 'inflation', c.inflation); push(w.mine, 'unemployment', c.unemployment); push(w.mine, 'food', 100 + foodPrice(w, i)); push(w.mine, 'hunger', c.hunger); push(w.mine, 'pop', pop(c))
    push(w.mine, 'cleanShare', c.clean / energyUse(c) * 100); push(w.mine, 'co2', emissions(c, i)); push(w.mine, 'influence', sumOf(w.why[i]!.influence)); push(w.mine, 'stability', c.stability)
    push(w.mine, 'exports', c.exports); push(w.mine, 'imports', c.imports); push(w.mine, 'capital', c.capital)
  }
  if (w.m % 12 === 0) {
    const row = (k: string, f: (i: number) => number) => (w.yearly[k] ??= []).push(w.c.map((_, i) => r3(f(i))))
    row('perHead', i => perHead(w.c[i]!)); row('gdp', i => gdp(w.c[i]!)); row('pop', i => pop(w.c[i]!)); row('support', i => w.c[i]!.support); row('debt', i => w.c[i]!.debt / gdp(w.c[i]!) * 100)
    row('hunger', i => w.c[i]!.hunger); row('cleanShare', i => w.c[i]!.clean / energyUse(w.c[i]!) * 100); row('co2', i => emissions(w.c[i]!, i)); row('unemployment', i => w.c[i]!.unemployment); row('influence', i => sumOf(w.why[i]!.influence))
  }
}

/** Moves the world by one month. Does nothing while the player has an open question or the game is over. */
export function tick(w: World): boolean {
  if (w.player && (w.player.pending.length || w.player.result)) return false
  advance(w)
  conditions(w, (i, id, p) => event(w, i, id, p))
  for (let i = 0; i < N; i++) if (w.player?.i !== i) govern(w, i)
  w.m++
  for (let i = 0; i < N; i++) review(w, i)
  record(w)
  const me = w.player
  if (me) {
    for (const g of me.target) g.now = goalValue(w, me.i, g.key)
    if (!me.result && w.m >= me.years * 12) { me.result = me.target.every(met) ? 'won' : 'lost'; me.endM = w.m }
  }
  return true
}
export function reply(w: World, n: number): boolean {
  const me = w.player, q = me?.pending[0]
  if (!me || !q || !EVENTS[q.id]!.options[n] || !choose(w, me.i, q.id, q.p, n)) return false
  me.pending.shift()
  return true
}
/** Lets the other countries go on after the end of the player's term. */
export function watchOn(w: World) { if (w.player) w.player = null }

// --- Saving ------------------------------------------------------------------
export function save(w: World): string {
  const why = w.why.map(o => Object.fromEntries(Object.entries(o).map(([k, l]) => [k, (l as Cause[]).map(c => [c[0], +c[1].toFixed(3)])])))
  return JSON.stringify({ orbe: 1, ...w, why })
}
export function load(text: string): World {
  const o = JSON.parse(text)
  if (o?.orbe !== 1 || o.version !== 1 || !Array.isArray(o.c) || o.c.length !== N || typeof o.m !== 'number' || !o.ties || !o.yearly) throw new Error('not a saved game')
  delete o.orbe
  return o as World
}
export const valueOf = (w: World, i: number, m: Metric) => sumOf(w.why[i]![m])
