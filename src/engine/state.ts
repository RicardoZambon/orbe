import { BASE_REL, INFO, N, STARTING_DISPUTES, key } from './data.ts'
import { P } from './params.ts'
import { LINES, type Budget, type Country, type Tie, type World } from './types.ts'

export const clamp = (v: number, a: number, b: number) => v < a ? a : v > b ? b : v
export const pop = (c: Country) => c.young + c.work + c.old
export const gdp = (c: Country) => c.potential * (1 + c.gap)
/** Useful energy a year: clean power plus the useful part of burned fuel. */
export const energyUse = (c: Country) => c.clean + P.heat * c.fossil
export const lv = (c: Country, id: string) => c.level[id] ?? 0
export const year = (w: World) => P.startYear + w.m / 12

/** Fixed facts of a country, worked out once from the starting figures. */
export type Base = {
  gdp: number; pop: number; perHead: number; oldShare: number; energy: number; bias: number; intensity: number
  foodNeed: number; foodCap: number; fuelCap: number; fuelTax: number; tax: number; spend: Budget
  births: number; deathsYoung: number; deathsWork: number; deathsOld: number; toOld: number; toWork: number; migration: number
  inflation: number; unemployment: number; debt: number; realRate: number; hunger: number; gapTrade: number
  buys: number; sells: number; stability: number; balance: number
}
export const BASE: Base[] = INFO.map(({ f }) => {
  const g = f.gdp!, people = f.pop!, perHead = g / people * 1000
  const young = people * f.young! / 100, old = people * f.old! / 100, work = people - young - old
  const energy = f.clean! + P.heat * f.fossil!, share = f.clean! / energy
  const usual = 0.0145 * energy * Math.pow(Math.max(0.02, 1 - share), 0.8)
  const fuelCap = Math.max(0, f.fossil! + f.fuelX! - f.fuelM!)
  const foodCap = Math.max(f.farm! * 1.4, f.foodX! - f.foodM! + people * 0.25)
  // Budget. Health and education are published. The other lines share what is left.
  const debtMoney = f.debt! / 100
  const inflationPart = 0.7 * clamp(f.inflation!, 0, 12)
  let realRate = 0.8 + 0.025 * Math.max(0, f.debt! - 50) + 0.9 * Math.max(0, -f.stability!)
  const interestCap = f.expense! * 0.14
  if ((realRate + inflationPart) * debtMoney > interestCap) realRate = interestCap / debtMoney - inflationPart
  const interest = (realRate + inflationPart) * debtMoney
  const poor = clamp(1 - Math.log(perHead / 1000) / Math.log(60), 0, 1)
  const want = { research: f.research! * 0.35, infra: 2.2 + poor, energy: 0.25, food: 0.3 + 0.6 * poor, defence: 1.7 }
  const rest = f.expense! - f.health! - f.education! - interest
  const total = Object.values(want).reduce((a, b) => a + b, 0) + 1
  const k = rest < total ? Math.max(0.15, rest / total) : 1
  const spend: Budget = {
    health: f.health!, education: f.education!, research: want.research * k, infra: want.infra * k, energy: want.energy * k,
    food: want.food * k, defence: want.defence * k, social: rest < total ? k : rest - total + 1,
  }
  const buys = f.imports!, sells = f.exports!
  // Money from fuel sales is a part of state income, so an exporter feels the world price.
  const fuelTax = Math.min(0.35 * Math.max(0, fuelCap - f.fossil!) * P.fuelValue / g * 100, f.revenue! * 0.7)
  const deaths = f.deaths! / 1000 * people
  const deathsOld = deaths * clamp(0.35 + f.old! * 0.025, 0.35, 0.86), deathsYoung = (deaths - deathsOld) * clamp(f.young! / 100, 0.1, 0.5)
  return {
    gdp: g, pop: people, perHead, oldShare: old / people, energy, bias: clamp(f.cleanAdded! / Math.max(1e-9, usual), 0.25, 2.5),
    intensity: f.fossil! > 0 ? f.co2! / f.fossil! : 0.27,
    foodCap, foodNeed: Math.max(foodCap * 0.05, foodCap + f.foodM! - f.foodX!), fuelCap, fuelTax, tax: f.revenue! - fuelTax, spend,
    births: f.births! / 1000, deathsYoung: deathsYoung / young, deathsWork: (deaths - deathsOld - deathsYoung) / work, deathsOld: deathsOld / old,
    toOld: clamp((old * f.oldGrowth! / 100 + deathsOld) / work, 0.004, 0.035), toWork: 1 / 15,
    migration: clamp(f.popGrowth! - (f.births! - f.deaths!) / 10, -2.5, 2.5),
    inflation: f.inflation!, unemployment: f.unemployment!, debt: f.debt!, realRate, hunger: f.hunger!,
    gapTrade: (sells - buys) / g, buys, sells, stability: clamp(50 + f.stability! * 18, 5, 90), balance: f.revenue! - f.expense!,
  }
})

export const emptyTie = (a: number, b: number): Tie => ({ rel: BASE_REL[a * N + b]!, tension: 0, rest: 0, deal: 0, pact: 0, sanction: 0, war: 0, goodwill: 0, access: 1, talked: -99 })
export const tie = (w: World, a: number, b: number): Tie => w.ties[key(a, b)] ??= emptyTie(a, b)
export const relation = (w: World, a: number, b: number) => w.ties[key(a, b)]?.rel ?? BASE_REL[a * N + b]!
/** Sanctions are stored as two bits: 1 when the lower index acts, 2 when the higher one acts. */
export const sanctionBit = (from: number, to: number) => from < to ? 1 : 2

export function newWorld(seed: number): World {
  const c = INFO.map(({ f }, i): Country => {
    const b = BASE[i]!
    return {
      young: b.pop * f.young! / 100, work: b.pop * (1 - (f.young! + f.old!) / 100), old: b.pop * f.old! / 100,
      potential: b.gdp, gap: 0, inflation: b.inflation, unemployment: b.unemployment,
      tax: b.tax, taxGoal: b.tax, spend: { ...b.spend }, goal: { ...b.spend }, debt: b.debt / 100 * b.gdp,
      stock: { health: 1, education: 1, infra: 1, research: 1 }, clean: f.clean!, fossil: f.fossil!, fuelCap: b.fuelCap, efficiency: 1,
      foodCap: b.foodCap, harvest: 1, hunger: b.hunger, support: 50, capital: 25, stability: b.stability, edge: 1, exports: b.sells, imports: b.buys,
      level: {}, building: [], mood: {}, drag: {}, low: 0, since: -((i * 7) % 48), falls: 0, aid: [], mediated: 0, aidGiven: 0, aidIn: 0,
      expect: 0, trade0: 0, momentum: 0, foodLag: 0, workers: 0, moved: 0, wars: 0, net: 0, blocked: 0, deals: 0, usedTax: b.tax, usedSocial: b.spend.social, usedHealth: 1, usedSchools: 1, push: 0,
    }
  })
  const w: World = {
    version: 1, seed, rng: seed | 0, m: 0, c, ties: {}, fuel: { price: 1, stock: P.fuelStock, usual: 1, made: 0, used: 0, rest: null }, food: { price: 1, stock: P.foodStock, usual: 1, made: 0, used: 0, rest: null }, cycle: 0,
    cleanCost: 1, cleanTotal: c.reduce((s, x) => s + x.clean, 0) * 6, emitted: 0, temp: P.temp0, step: Math.floor(P.temp0 * 10 + 1e-9), enso: 0.2, ensoV: 0.05,
    news: [], player: null, yearly: {}, world: {}, mine: {}, why: c.map(() => ({})), totals: { warMonths: 0, wars: 0, falls: 0, defaults: 0 },
  }
  for (const d of STARTING_DISPUTES) {
    const t = tie(w, d.a, d.b)
    t.tension = t.rest = d.level; t.basis = d.basis
    t.rel = Math.max(-90, t.rel - 0.7 * d.level)
  }
  return w
}
export const total = (b: Budget) => LINES.reduce((s, l) => s + b[l], 0)
