import { BASE_REL, BUYS, DEPEND, baseCauses, INFO, N, SAME_MARKET, ZONES } from './data.ts'
import { P, PROGRAMME } from './params.ts'
import { noise, rnd } from './rng.ts'
import { BASE, clamp, energyUse, gdp, lv, pop, tie, total } from './state.ts'
import { LINES, type Cause, type Country, type Market, type Metric, type News, type World } from './types.ts'

const DT = 1 / 12
/** Collects causes. The value is their sum, so the explanation and the number cannot differ. */
class Sum {
  list: Cause[] = []; v = 0
  add(key: string, x: number) { if (x !== 0) { this.list.push([key, x]); this.v += x } return this }
}
/** Splits the change of a product between its factors, by the size of their logarithms. */
export function parts(start: number, factors: [string, number][]): Sum {
  const s = new Sum().add('start', start)
  let log = 0
  for (const f of factors) log += Math.log(f[1])
  const end = start * Math.exp(log), k = Math.abs(log) < 1e-9 ? start : (end - start) / log
  for (const [key, f] of factors) s.add(key, k * Math.log(f))
  return s
}
const put = (w: World, i: number, m: Metric, s: Sum) => { w.why[i]![m] = s.list; return s.v }
export const sumOf = (list: Cause[] | undefined) => (list ?? []).reduce((a, c) => a + c[1], 0)

export function tell(w: World, key: string, who: number, tone: News['tone'], p?: News['p']) {
  w.news.push({ m: w.m, key, who, tone, ...(p ? { p } : {}) })
  if (w.news.length > 240) w.news.splice(0, w.news.length - 240)
}
export const mood = (c: Country, key: string, v: number) => { c.mood[key] = clamp((c.mood[key] ?? 0) + v, -30, 30) }
export const drag = (c: Country, key: string, v: number) => { c.drag[key] = clamp((c.drag[key] ?? 0) + v, -40, 20) }
const fade = (r: Record<string, number>, k: number) => { for (const x in r) { r[x]! *= k; if (Math.abs(r[x]!) < 0.03) delete r[x] } }

/** How El Niño (above 0) or La Niña (below 0) changes the chance of drought in a zone. */
const NINO: Record<string, number> = { southEastAsia: 1, oceania: 0.9, southAsia: 0.6, southernAfrica: 0.8, centralAmerica: 0.5, southCone: -0.7, eastAfrica: -0.9, northAmerica: -0.4, middleEast: -0.3 }

function weather(w: World) {
  // The Pacific swings between warm and cold phases in about four years.
  w.ensoV += -0.017 * w.enso - 0.03 * w.ensoV + 0.055 * noise(w); w.enso = clamp(w.enso + w.ensoV, -2.2, 2.2)
  const warm = w.temp - P.temp0
  const dry: Record<string, number> = {}
  for (const z of ZONES) {
    const p = 0.0105 * Math.exp(0.7 * warm + 0.9 * (NINO[z] ?? 0) * w.enso)
    if (rnd(w) < p) dry[z] = 0.06 + 0.26 * rnd(w) * rnd(w) + 0.04 * warm
  }
  for (let i = 0; i < N; i++) {
    const c = w.c[i]!, d = dry[INFO[i]!.zone]
    c.harvest += (1 - c.harvest) / 7
    if (d !== undefined) {
      const loss = clamp(d * (0.5 + rnd(w)) * (1 - 0.2 * lv(c, 'irrigation')), 0, 0.4)
      c.harvest *= 1 - loss
      if (loss > 0.06) event(w, i, 'drought', { loss: Math.round(loss * 100) })
    }
    // Floods, storms and heat. Small countries can be hit as a whole, large ones only in part.
    if (rnd(w) < 0.006 * Math.exp(0.6 * warm)) {
      const size = clamp(Math.pow(BASE[i]!.gdp / 20, -0.22), 0.12, 2.4)
      const hit = clamp(0.35 * size / Math.pow(0.06 + rnd(w), 0.8), 0.05, 14) * (1 - 0.2 * lv(c, 'shelter'))
      drag(c, 'disaster', -hit * 1.2); c.debt += gdp(c) * hit / 400
      if (hit > 0.5) event(w, i, 'storm', { loss: +hit.toFixed(1) })
    }
  }
  for (const z in dry) tell(w, 'droughtZone', -1, -1, { zone: z })
}

/** Something happened to a country. The player gets a choice; other governments choose by themselves. */
export type EventHook = (w: World, i: number, id: string, p: Record<string, number>) => void
let hook: EventHook = () => {}
export const onEvent = (h: EventHook) => { hook = h }
export const event = (w: World, i: number, id: string, p: Record<string, number>) => hook(w, i, id, p)

function market(m: Market, made: number, used: number, normal: number, power: number, shock: number) {
  m.made = made; m.used = used
  // Territories outside the model keep buying or selling what was left over at the start.
  if (m.rest === null) m.rest = made - used
  m.stock = Math.max(0.15, m.stock + (made - used - m.rest) / Math.max(1e-9, used))
  const goal = Math.pow(normal / m.stock, power)
  m.price = clamp(m.price + (goal - m.price) * 0.3, 0.3, 5) * Math.exp(shock)
  m.usual += (m.price - m.usual) / 40
}

function energy(w: World) {
  let made = 0, used = 0, added = 0
  const world = w.fuel.price
  for (let i = 0; i < N; i++) {
    const c = w.c[i]!, b = BASE[i]!, g = gdp(c)
    c.efficiency *= Math.exp((-0.008 - 0.02 * building(c, 'efficiency')) * DT)
    const local = world * (1 + 0.3 * lv(c, 'carbon'))
    const need = b.energy * Math.pow(g / b.gdp, 0.85) * c.efficiency * Math.pow(local, -0.07)
    const share = clamp(c.clean / need, 0, 1)
    const pull = Math.pow(local / w.cleanCost, 0.45), age = Math.exp(-w.m / 180), bias = 1 + (b.bias - 1) * age
    const own = 0.0145 * need * Math.pow(1 - share, 0.8) * pull * bias * (1 + 0.35 * lv(c, 'grid')) * (0.7 + 0.3 * c.stock.infra)
    const state = (c.spend.energy - b.spend.energy) / 100 * g / (P.cleanPrice * w.cleanCost)
    const add = clamp(own + state, 0, need * 0.06) * (share > 0.995 ? 0 : 1) + need * 0.05 / 72 * 12 * building(c, 'firm')
    c.clean = Math.min(c.clean + add * DT, need); added += add
    c.fossil = Math.max(0, (need - c.clean) / P.heat)
    // Price moves investment in wells and mines. Old ones run out slowly.
    c.fuelCap *= Math.exp((0.004 + 0.12 * Math.log(world) + 0.075 * building(c, 'field')) * DT)
    made += fuelMade(w, i); used += c.fossil
    w.emitted += c.fossil * b.intensity * DT / 1000
  }
  w.emitted += P.land * DT
  w.cleanTotal += w.c.reduce((s, c) => s + c.clean, 0) * DT
  w.cleanCost = Math.pow(w.cleanTotal / CLEAN0, -0.22)
  w.temp = P.temp0 + w.emitted / 1000 * P.tempPerTt + P.otherGas * w.m * DT
  market(w.fuel, made, used, P.fuelStock, 1.3, 0.042 * noise(w))
}
const CLEAN0 = INFO.reduce((s, x) => s + x.f.clean!, 0) * 6
export const building = (c: Country, id: string) => c.building.some(b => b.id === id) ? 1 : 0
/** Fuel produced now, TWh a year. War in a producer country cuts it. */
export const fuelMade = (w: World, i: number) => w.c[i]!.fuelCap * clamp(Math.pow(w.fuel.price, 0.12), 0.75, 1.08) * (atWar(w, i) ? 0.8 : 1)
export const emissions = (c: Country, i: number) => c.fossil * BASE[i]!.intensity
export const foodMade = (w: World, i: number) => w.c[i]!.foodCap * w.c[i]!.harvest * (atWar(w, i) ? 0.85 : 1)
export const foodNeed = (w: World, i: number) => { const b = BASE[i]!, c = w.c[i]!; return b.foodNeed * pop(c) / b.pop * Math.pow(Math.max(0.2, perHead(c) / b.perHead), 0.15) * Math.pow(w.food.price, -0.12) }
export const perHead = (c: Country) => gdp(c) / pop(c) * 1000
/** Net sales abroad in billion dollars a year. */
export const fuelNet = (w: World, i: number) => (fuelMade(w, i) - w.c[i]!.fossil) * P.fuelValue * w.fuel.price
export const foodNet = (w: World, i: number) => (foodMade(w, i) - foodNeed(w, i)) * w.food.price
export const warsOf = (w: World, i: number) => w.c[i]!.wars
export const atWar = (w: World, i: number) => warsOf(w, i) > 0

function food(w: World) {
  let made = 0, used = 0
  const warm = w.temp - P.temp0
  for (let i = 0; i < N; i++) {
    const c = w.c[i]!, b = BASE[i]!
    const heat = Math.abs(INFO[i]!.lat) < 32 ? 1 : 0.4
    const grow = 0.0115 + 0.1 * Math.log(w.food.price) + 0.006 * (c.spend.food - b.spend.food) + 0.045 * building(c, 'irrigation') - 0.012 * warm * heat * (1 - 0.2 * lv(c, 'shelter'))
    c.foodCap *= Math.exp(clamp(grow, -0.05, 0.09) * DT)
    made += foodMade(w, i); used += foodNeed(w, i)
  }
  market(w.food, made, used, P.foodStock, 1.5, 0.016 * noise(w))
  for (let i = 0; i < N; i++) {
    const c = w.c[i]!, need = foodNeed(w, i), outside = clamp((need - foodMade(w, i)) / need, 0, 1)
    const calm = lv(c, 'reserve') ? 0.6 : 1, blocked = blockade(w, i)
    const s = parts(100, [
      ['worldFood', Math.pow(w.food.price, (0.25 + 0.6 * outside) * calm)],
      ['harvest', Math.pow(c.harvest, -0.55 * (1 - outside) * calm)],
      ['fuel', Math.pow(w.fuel.price, 0.1)],
      ['sanctions', 1 + 0.25 * blocked], ['war', atWar(w, i) ? 1.15 : 1],
    ])
    s.add('normal', -100)
    put(w, i, 'food', s)
    const f = parts(100, [['worldFuel', w.fuel.price], ['carbon', 1 + 0.3 * lv(c, 'carbon')]]); f.add('normal', -100)
    put(w, i, 'fuel', f)
  }
}
/** Share of trade that is under sanctions. */
export const blockade = (w: World, i: number) => w.c[i]!.blocked
/** Percent change of the local food price against the start. */
export const foodPrice = (w: World, i: number) => sumOf(w.why[i]!.food)

const ACCESS = new Float32Array(N * N).fill(1)
/** Fills the access table for this month. Only pairs with a tie differ from 1. */
function access(w: World, on: boolean) {
  for (const k in w.ties) {
    const t = w.ties[k]!
    if (t.access === 1) continue
    const at = k.indexOf('_'), a = +k.slice(0, at), b = +k.slice(at + 1)
    ACCESS[a * N + b] = ACCESS[b * N + a] = on ? t.access : 1
  }
}
export const reach = (w: World, i: number) => Math.pow(w.c[i]!.potential / BASE[i]!.gdp, 0.9) * w.c[i]!.edge * (1 + 0.05 * lv(w.c[i]!, 'ports')) * (atWar(w, i) ? 0.8 : 1)

function trade(w: World) {
  const sells = new Float64Array(N), buys = new Float64Array(N), can = new Float64Array(N)
  let mean = 0, weight = 0
  for (let i = 0; i < N; i++) { can[i] = reach(w, i); mean += can[i]! * BASE[i]!.sells; weight += BASE[i]!.sells }
  mean /= weight
  access(w, true)
  for (let i = 0; i < N; i++) {
    const c = w.c[i]!, b = BUYS[i]!, n = b.from.length
    let all = 0, open = 0
    for (let k = 0; k < n; k++) { const s = b.from[k]!, a = b.share[k]! * ACCESS[i * N + s]!; open += a; all += a * can[s]! / mean }
    const want = b.total * Math.pow(gdp(c) / BASE[i]!.gdp, 1.02) * Math.pow(open, 0.4) * (1 + 0.03 * lv(c, 'ports'))
    buys[i] = want
    for (let k = 0; k < n; k++) { const s = b.from[k]!; sells[s]! += want * b.share[k]! * ACCESS[i * N + s]! * can[s]! / mean / all }
  }
  access(w, false)
  for (let i = 0; i < N; i++) {
    const c = w.c[i]!, g = gdp(c), before = (c.exports - c.imports) / g
    const fuel = fuelNet(w, i), eat = foodNet(w, i)
    c.exports = sells[i]! + Math.max(0, fuel) + Math.max(0, eat)
    c.imports = buys[i]! + Math.max(0, -fuel) + Math.max(0, -eat); c.net = fuel + eat
    const now = (c.exports - c.imports) / g
    if (w.m === 0) c.trade0 = now
    else c.push += clamp(0.25 * (now - before), -0.012, 0.012)
    c.edge = clamp(c.edge * Math.exp(clamp(c.trade0 - now, -0.3, 0.3) * 0.5 * DT), 0.3, 3)
  }
}

/** Yearly flow of goods (without fuel and food) from seller to buyer in billion dollars. */
export function flows(w: World, i: number): { sells: { i: number; v: number }[]; buys: { i: number; v: number }[] } {
  const can = Float64Array.from({ length: N }, (_, k) => reach(w, k)), mine: { i: number; v: number }[] = [], theirs: { i: number; v: number }[] = []
  access(w, true)
  for (let j = 0; j < N; j++) {
    const b = BUYS[j]!, n = b.from.length
    let all = 0, open = 0
    for (let k = 0; k < n; k++) { const s = b.from[k]!, a = b.share[k]! * ACCESS[j * N + s]!; open += a; all += a * can[s]! }
    const want = b.total * Math.pow(gdp(w.c[j]!) / BASE[j]!.gdp, 1.02) * Math.pow(open, 0.4) * (1 + 0.03 * lv(w.c[j]!, 'ports'))
    for (let k = 0; k < n; k++) {
      const s = b.from[k]!, v = want * b.share[k]! * ACCESS[j * N + s]! * can[s]! / all
      if (s === i) mine.push({ i: j, v }); else if (j === i) theirs.push({ i: s, v })
    }
  }
  access(w, false)
  const top = (x: { i: number; v: number }[]) => x.sort((a, b) => b.v - a.v)
  return { sells: top(mine), buys: top(theirs) }
}

function people(w: World) {
  const raw = new Float64Array(N)
  let into = 0, out = 0, world = 0, heads = 0
  for (const c of w.c) { world += gdp(c); heads += pop(c) }
  const mean = world / heads * 1000 / BASE_HEAD
  for (let i = 0; i < N; i++) {
    const c = w.c[i]!, b = BASE[i]!, gain = Math.log(perHead(c) / b.perHead / mean)
    raw[i] = (b.migration * (0.25 + 0.75 * Math.exp(-w.m / 48)) + 0.4 * gain + 0.25 * lv(c, 'doors') - (atWar(w, i) ? 1.2 : 0) - 0.03 * Math.max(0, c.hunger - b.hunger)) / 100 * pop(c)
    if (raw[i]! > 0) into += raw[i]!; else out -= raw[i]!
  }
  const mid = (into + out) / 2 // people who leave and people who arrive must be the same number
  for (let i = 0; i < N; i++) {
    const c = w.c[i]!, b = BASE[i]!, heads = pop(c)
    const births = b.births * heads * Math.exp(-0.008 * w.m * DT * clamp(b.births * 60, 0.3, 1.6)) * (1 + 0.07 * lv(c, 'childcare')) * (c.work / heads) / (WORK0[i]!)
    const care = Math.pow(c.stock.health, -0.15) * Math.exp(-0.007 * w.m * DT)
    const bad = (1 + 0.006 * Math.max(0, c.hunger - b.hunger)) * (atWar(w, i) ? 1.12 : 1)
    const dy = c.young * b.deathsYoung * care * bad, dw = c.work * b.deathsWork * care * bad, dold = c.old * b.deathsOld * care * bad
    const up = c.young * b.toWork, blend = Math.exp(-w.m / 200), age = c.work * (b.toOld * blend + 0.021 * (1 - blend))
    const move = raw[i]! * (raw[i]! > 0 ? (into ? mid / into : 0) : (out ? mid / out : 0))
    c.young = Math.max(1e-4, c.young + (births - dy - up + move * 0.2) * DT)
    c.work = Math.max(1e-4, c.work + (up - dw - age + move * 0.75) * DT)
    c.old = Math.max(1e-4, c.old + (age - dold + move * 0.05) * DT)
    c.moved = move; c.workers = ((up - dw - age + move * 0.75) / c.work) * 100
  }
}
const WORK0 = BASE.map((_, i) => 1 - (INFO[i]!.f.young! + INFO[i]!.f.old!) / 100)
const BASE_HEAD = BASE.reduce((s, b) => s + b.gdp, 0) / BASE.reduce((s, b) => s + b.pop, 0) * 1000

/** Causes of long-run growth without the starting momentum. Percent a year. */
function structure(w: World, i: number): Sum {
  const c = w.c[i]!, b = BASE[i]!, s = new Sum(), g = gdp(c)
  const quality = clamp(0.2 + c.stability / 100 + 0.35 * (c.stock.education - 1), 0.1, 1.2)
  s.add('frontier', 1.0)
  s.add('catchUp', 2.7 * quality * Math.max(0, Math.log(65000 / perHead(c))) / Math.log(65))
  s.add('workers', 0.6 * clamp(c.workers, -3, 4))
  s.add('schools', 1.1 * Math.log(c.stock.education)); s.add('roads', 1.0 * Math.log(c.stock.infra))
  s.add('research', 0.8 * Math.log(c.stock.research)); s.add('health', 0.4 * Math.log(c.stock.health))
  s.add('tax', -0.07 * (c.tax - b.tax))
  const debt = c.debt / g * 100
  s.add('debt', -0.014 * clamp(Math.max(debt, 60) - Math.max(b.debt, 60), 0, 110))
  const hot = Math.abs(INFO[i]!.lat) < 30 ? 0.6 : 0.25
  s.add('climate', -hot * (w.temp - P.temp0) * (1 - 0.15 * lv(c, 'shelter')))
  s.add('fuel', clamp(0.45 * (fuelNet(w, i) / g * 100) * Math.log(w.fuel.price / w.fuel.usual), -4, 4))
  s.add('food', clamp(0.3 * (foodNet(w, i) / g * 100) * Math.log(w.food.price / w.food.usual), -2, 2))
  s.add('unrest', c.support < 30 ? -0.08 * (30 - c.support) : 0)
  s.add('sanctions', -7 * blockade(w, i))
  s.add('deals', 0.35 * Math.sqrt(c.deals) * Math.exp(-w.m / 400))
  s.add('war', -5 * Math.min(2, warsOf(w, i)))
  return s
}

function economy(w: World) {
  let gapSum = 0, size = 0
  for (const c of w.c) { gapSum += c.gap * c.potential; size += c.potential }
  const mean = gapSum / size
  w.cycle = w.cycle * 0.94 + 0.0018 * noise(w)
  for (let i = 0; i < N; i++) {
    const c = w.c[i]!, b = BASE[i]!, open = clamp((c.exports + c.imports) / gdp(c) / 2, 0, 0.8)
    const s = structure(w, i)
    if (w.m === 0) c.momentum = clamp(INFO[i]!.f.growth!, -1.5, 7.5) - s.v
    s.add('momentum', c.momentum * Math.exp(-w.m / 130))
    for (const k in c.drag) s.add(k, c.drag[k]!)
    c.potential *= Math.exp(clamp(s.v, -30, 15) / 100 * DT)

    // Budget lines move to the decision at a limited speed. That is the delay between a law and its effect.
    const before = total(c.spend) - c.tax
    for (const l of LINES) c.spend[l] += clamp(c.goal[l] - c.spend[l], -0.12, 0.12)
    c.tax += clamp(c.taxGoal - c.tax, -0.15, 0.15)
    const push = total(c.spend) - c.tax - before
    const was = c.gap
    c.gap += c.push - 0.07 * c.gap + 0.4 * push / 100 + w.cycle * (0.4 + open) * 0.5 + 0.02 * (mean - c.gap) * open + 0.0022 * noise(w) - 0.00012 * Math.max(0, w.fuel.price / w.fuel.usual - 1.1) * 10
    c.push = 0; c.gap = clamp(c.gap, -0.18, 0.1)
    s.add('cycle', Math.log((1 + c.gap) / (1 + was)) * 1200)
    put(w, i, 'growth', s)

    c.unemployment += (clamp(b.unemployment * (0.6 + 0.4 * Math.exp(-w.m / 120)) + 2 * (1 - Math.exp(-w.m / 120)) - 45 * c.gap - 0.6 * lv(c, 'childcare') * 0.5, 0.8, 45) - c.unemployment) * 0.12

    const settle = Math.exp(-w.m / 40), p = new Sum()
    p.add('target', 2.5); p.add('past', (clamp(b.inflation, -2, 120) - 2.5) * settle)
    p.add('foodPrice', clamp(0.06 * (foodPrice(w, i) - c.foodLag), -4, 12))
    p.add('fuelPrice', clamp(5 * Math.log(w.fuel.price / w.fuel.usual), -3, 6)); p.add('heat', 45 * Math.max(-0.05, c.gap))
    p.add('debt', 0.05 * Math.max(0, c.debt / gdp(c) * 100 - Math.max(110, b.debt * 1.15)))
    p.add('war', atWar(w, i) ? 5 : 0)
    c.foodLag = c.foodLag + (foodPrice(w, i) - c.foodLag) / 14
    if (p.v < -1.5) p.add('floor', -1.5 - p.v)
    c.inflation = put(w, i, 'inflation', p)

    budget(w, i)

    const old = c.old / pop(c), need = 1 + 0.55 * (old / b.oldShare - 1)
    const run = (id: string) => 0.2 * lv(c, id)
    const go = (k: 'health' | 'education' | 'infra' | 'research', extra: number, n = 1) => {
      const goal = clamp((c.spend[k] + 0.8) / (b.spend[k] + 0.8) / n, 0.4, 2.2)
      c.stock[k] += (Math.pow(goal, 0.7) + extra - c.stock[k]) * DT / 4.5
    }
    go('health', run('clinics'), need); go('education', run('teachers')); go('infra', 0.9 * run('ports')); go('research', 1.3 * run('labs'))
  }
}

/** Nominal interest on the debt in percent. */
export function interestRate(c: Country, i: number): number {
  const b = BASE[i]!, d = c.debt / gdp(c) * 100
  return Math.max(0.2, b.realRate + 0.015 * (Math.max(d, 40) - Math.max(b.debt, 40)) + 0.02 * Math.max(0, d - Math.max(150, b.debt)) + 0.02 * (b.stability - c.stability) - 0.3 * lv(c, 'courts') + 0.7 * clamp(c.inflation, 0, 12))
}
function budget(w: World, i: number) {
  const c = w.c[i]!, b = BASE[i]!, g = gdp(c), s = new Sum()
  s.add('tax', c.tax + 0.8 * lv(c, 'taxes'))
  s.add('fuelTax', 0.35 * Math.max(0, fuelNet(w, i)) / g * 100 * FUEL_TAX[i]!)
  s.add('carbon', 0.3 * lv(c, 'carbon') * 0.4 * c.fossil * P.fuelValue / g * 100)
  for (const l of LINES) s.add(l, -c.spend[l])
  let run = 0, build = 0, aid = 0
  for (const k in c.level) run += PROGRAMME[k]!.run * c.level[k]!
  for (const x of c.building) build += x.cost / PROGRAMME[x.id]!.months * 12
  for (const a of c.aid) aid += a.cost
  s.add('running', -run); s.add('building', -build); s.add('aid', -aid / g * 100)
  s.add('interest', -interestRate(c, i) * c.debt / g)
  const v = put(w, i, 'balance', s)
  c.debt = Math.max(0, c.debt * (1 - 0.7 * clamp(c.inflation, 0, 12) / 100 * DT) - v / 100 * g * DT)
  if (c.debt / g > 1.6 + 1.3 * b.debt / 100 && c.debt / g > 2 || interestRate(c, i) * c.debt / g > 0.55 * (c.tax + 4)) {
    c.debt *= 0.6; c.push -= 0.05; mood(c, 'default', -14); drag(c, 'default', -3); w.totals.defaults++
    tell(w, 'default', i, -1)
  }
}
const FUEL_TAX = BASE.map((b, i) => { const n = 0.35 * Math.max(0, b.fuelCap - INFO[i]!.f.fossil!) * P.fuelValue / b.gdp * 100; return n > 0 ? b.fuelTax / n : 0 })

function society(w: World) {
  for (let i = 0; i < N; i++) {
    const c = w.c[i]!, b = BASE[i]!, rich = perHead(c) / b.perHead, eat = foodPrice(w, i)
    const hungry = pop(c) * c.hunger / 100
    const h = parts(b.hunger, [
      ['income', Math.pow(clamp(rich, 0.2, 20), -0.33)], ['foodPrice', Math.pow(1 + Math.max(-60, eat) / 100, 0.8)],
      ['care', Math.pow((c.spend.social + 2) / (b.spend.social + 2), -0.4)], ['meals', Math.pow(0.78, lv(c, 'meals'))],
      ['aid', Math.exp(-1.1 * c.aidIn / (hungry * 0.2 + 0.02))], ['jobs', Math.exp(0.015 * clamp(c.unemployment - b.unemployment, -10, 20))],
      ['war', atWar(w, i) ? 1.5 : 1],
    ])
    if (h.v > 70) h.add('limit', 70 - h.v)
    if (h.v < 0.5) h.add('limit', 0.5 - h.v)
    c.hunger += (put(w, i, 'hunger', h) - c.hunger) / 16

    const g = sumOf(w.why[i]!.growth?.filter(x => x[0] !== 'cycle')) - (c.workers * 0.5)
    if (w.m === 0) c.expect = g
    c.expect += (g - c.expect) / 60
    const s = new Sum().add('base', 50)
    s.add('income', clamp(4 * (g - c.expect) + 1.5 * clamp(g, -3, 4) - 2.5 + 160 * c.gap, -22, 16))
    s.add('jobs', clamp(-1.1 * (c.unemployment - b.unemployment) - 0.35 * (c.unemployment - 6), -16, 6))
    s.add('prices', clamp(-0.9 * Math.max(0, c.inflation - 4) + (c.inflation < 4 ? 1.5 : 0), -14, 2))
    s.add('foodPrice', clamp(-0.42 * (eat - c.foodLag) - 0.05 * eat, -15, 6))
    s.add('hunger', clamp(-1.2 * (c.hunger - b.hunger), -12, 9) - Math.min(6, 0.15 * c.hunger))
    c.usedHealth += (c.stock.health - c.usedHealth) / 110; c.usedSchools += (c.stock.education - c.usedSchools) / 110
    s.add('health', 16 * (c.stock.health - c.usedHealth) + 5 * (c.stock.health - 1)); s.add('schools', 10 * (c.stock.education - c.usedSchools) + 3 * (c.stock.education - 1))
    // People compare with what they are used to, and slowly get used to a new level.
    c.usedTax += (c.tax - c.usedTax) / 60; c.usedSocial += (c.spend.social - c.usedSocial) / 60
    s.add('care', clamp(2.4 * (c.spend.social - c.usedSocial) + 0.5 * (c.spend.social - b.spend.social), -14, 12))
    s.add('tax', clamp(-1.9 * (c.tax - c.usedTax) - 0.45 * (c.tax - b.tax), -16, 10))
    s.add('order', 0.12 * (c.stability - 50)); s.add('war', -7 * Math.min(2, warsOf(w, i)))
    s.add('wear', -Math.min(8, (w.m - c.since) * 0.1))
    for (const k in c.mood) s.add(k, c.mood[k]!)
    if (s.v > 95) s.add('limit', 95 - s.v)
    if (s.v < 2) s.add('limit', 2 - s.v)
    c.support += (put(w, i, 'support', s) - c.support) * 0.13
    c.capital = clamp(c.capital + 0.75 + (c.support - 45) * 0.028, 0, 100)
    c.stability = clamp(c.stability + (b.stability + 0.45 * (c.support - 48) + 7 * lv(c, 'courts') - 14 * Math.min(2, warsOf(w, i)) - c.stability) / 40, 2, 97)
    fade(c.mood, 0.935); fade(c.drag, 0.88)
  }
}

function works(w: World) {
  for (let i = 0; i < N; i++) {
    const c = w.c[i]!
    c.aidIn = 0
    for (const b of c.building) b.left--
    for (const b of c.building) if (b.left <= 0) {
      c.level[b.id] = lv(c, b.id) + 1; mood(c, 'programme', 3)
      if (b.id === 'carbon') mood(c, 'carbon', -9)
      if (b.id === 'doors') mood(c, 'doors', -5)
      if (b.id === 'meals') mood(c, 'meals', 5)
      tell(w, 'done', i, 1, { programme: b.id })
    }
    c.building = c.building.filter(b => b.left > 0)
  }
  for (let i = 0; i < N; i++) for (const a of w.c[i]!.aid) { a.left--; w.c[a.to]!.aidIn += a.cost; w.c[i]!.aidGiven += a.cost / 12 }
  for (const c of w.c) c.aid = c.aid.filter(a => a.left > 0)
}

function diplomacy(w: World) {
  const war = new Uint8Array(N), blocked = new Float64Array(N), deals = new Float64Array(N)
  for (const k in w.ties) {
    const t = w.ties[k]!, at = k.indexOf('_'), a = +k.slice(0, at), b = +k.slice(at + 1)
    const s = tieCauses(w, a, b); let goal = 0
    for (const c of s) goal += c[1]
    t.rel += (clamp(goal, -100, 100) - t.rel) / 20
    t.goodwill *= 0.985
    const want = t.war ? 0.05 : t.sanction ? (t.sanction === 3 ? 0.2 : 0.35) : t.deal && !SAME_MARKET[a * N + b] ? 1.3 : 1
    t.access += clamp(want - t.access, -0.12, 0.03); if (Math.abs(t.access - want) < 0.001) t.access = want
    if (t.tension > 0 || t.rel < -45) {
      const deep = DEPEND[a * N + b]! + DEPEND[b * N + a]!
      const weak = (w.c[a]!.support < 32 ? 1 : 0) + (w.c[b]!.support < 32 ? 1 : 0)
      t.tension = clamp(t.tension + (t.rest * 0.93 - t.tension) * 0.02 + (rnd(w) < 0.045 + 0.015 * weak ? 5 + 14 * rnd(w) : 0) - 4 * deep * DT - (t.deal ? 0.12 : 0), 0, 100)
      if (t.tension < 0.5 && !t.basis) t.tension = 0
      if (!t.war && t.tension > 82 && t.talked < w.m - 5) for (const i of [a, b]) if (w.player?.i === i) event(w, i, 'incident', { with: i === a ? b : a })
      if (!t.war && t.tension >= 96 && rnd(w) < 0.09) {
        t.war = 1; w.totals.wars++; tell(w, 'war', a, -1, { with: b }); mood(w.c[a]!, 'rally', 6); mood(w.c[b]!, 'rally', 6)
      }
    }
    if (t.war) {
      t.war++; t.tension = 98; w.totals.warMonths++
      if (t.war > 9 && rnd(w) < 0.055) { t.war = 0; t.tension = 62; t.goodwill = Math.min(t.goodwill, -12); tell(w, 'peace', a, 1, { with: b }) }
      else { war[a]!++; war[b]!++; w.c[a]!.debt += gdp(w.c[a]!) * 0.0015; w.c[b]!.debt += gdp(w.c[b]!) * 0.0015 }
    }
    if (t.sanction || t.war) { blocked[a]! += DEPEND[a * N + b]!; blocked[b]! += DEPEND[b * N + a]! }
    if (t.deal && !SAME_MARKET[a * N + b]) { deals[a]! += DEPEND[a * N + b]! * 10; deals[b]! += DEPEND[b * N + a]! * 10 }
  }
  w.c.forEach((c, i) => { c.wars = war[i]!; c.blocked = blocked[i]!; c.deals = deals[i]! })
}
export function tieCauses(w: World, a: number, b: number): Cause[] {
  const t = w.ties[a < b ? a + '_' + b : b + '_' + a], out: Cause[] = baseCauses(a, b).filter(c => c[1] !== 0)
  if (!t) return out
  const add = (k: string, v: number) => { if (v) out.push([k, v]) }
  add('tension', -0.7 * t.tension); add('deal', t.deal ? 14 : 0); add('pact', t.pact ? 10 : 0)
  add('sanctions', t.sanction ? (t.sanction === 3 ? -45 : -32) : 0); add('goodwill', t.goodwill); add('war', t.war ? -50 : 0)
  for (const [x, y] of [[a, b], [b, a]] as const) for (const d of w.c[x]!.aid) if (d.to === y) add('aid', 12)
  return out
}

const WEIGHT = BASE.map(b => Math.sqrt(b.gdp)), ALL = WEIGHT.reduce((a, b) => a + b, 0)
export function influence(w: World, i: number): number {
  const c = w.c[i]!, s = new Sum(), b = BASE_FRIENDS
  let friends = b[i]!, deals = 0, feuds = 0
  for (const j of NEAR(w, i)) {
    const t = tie(w, i, j)
    friends += WEIGHT[j]! / ALL * (t.rel - BASE_REL_OF(i, j))
    if (t.deal) deals++; if (t.pact) deals += 0.7
    if (t.war) feuds += 6; else if (t.sanction) feuds += 1
  }
  s.add('friends', 0.8 * friends); s.add('size', 5 * Math.log10(1 + gdp(c))); s.add('deals', 4.2 * Math.sqrt(deals))
  s.add('aid', 7 * Math.sqrt(c.aidGiven / gdp(c) * 100)); s.add('mediation', 4 * Math.sqrt(c.mediated))
  s.add('example', 10 * Math.max(0, c.clean / energyUse(c) - INFO[i]!.f.clean! / BASE[i]!.energy) + (c.hunger < BASE[i]!.hunger * 0.6 && BASE[i]!.hunger > 3 ? 3 : 0))
  s.add('feuds', -feuds)
  return put(w, i, 'influence', s)
}
const BASE_REL_OF = (i: number, j: number) => BASE_REL[i * N + j]!
const BASE_FRIENDS = BASE.map((_, i) => { let s = 0; for (let j = 0; j < N; j++) if (j !== i) s += WEIGHT[j]! / ALL * BASE_REL[i * N + j]!; return s })
const NEAR_CACHE = new WeakMap<World, { m: number; list: number[][] }>()
/** Countries that have a tie with `i`. */
export function NEAR(w: World, i: number): number[] {
  let c = NEAR_CACHE.get(w)
  if (!c || c.m !== w.m) {
    const list: number[][] = Array.from({ length: N }, () => [])
    for (const k in w.ties) { const at = k.indexOf('_'), a = +k.slice(0, at), b = +k.slice(at + 1); list[a]!.push(b); list[b]!.push(a) }
    NEAR_CACHE.set(w, c = { m: w.m, list })
  }
  return c.list[i]!
}
export const forgetNear = (w: World) => { NEAR_CACHE.delete(w) }

/** One month of physics. Decisions and reviews are in `index.ts`. */
export function advance(w: World) {
  diplomacy(w); weather(w); works(w); energy(w); food(w); trade(w); people(w); economy(w); society(w)
  forgetNear(w)
  for (let i = 0; i < N; i++) influence(w, i)
}
