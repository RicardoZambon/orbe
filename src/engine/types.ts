/** One named part of a value. The value is always the exact sum of its causes. */
export type Cause = [key: string, v: number]
export const METRICS = ['growth', 'support', 'inflation', 'balance', 'food', 'fuel', 'hunger', 'influence'] as const
export type Metric = typeof METRICS[number]

export const LINES = ['health', 'education', 'social', 'infra', 'research', 'energy', 'food', 'defence'] as const
export type Line = typeof LINES[number]
export type Budget = Record<Line, number>

export type Country = {
  /** People in millions: under 15, 15 to 64, 65 and over. */
  young: number; work: number; old: number
  /** Yearly output in billion 2025 dollars if the economy ran at its normal level, and the distance from it. */
  potential: number; gap: number
  inflation: number; unemployment: number
  /** Percent of output. `goal` is what the government decided; the real value moves there over months. */
  tax: number; taxGoal: number; spend: Budget; goal: Budget
  debt: number
  /** Quality of services against need. 1 is the starting level. */
  stock: { health: number; education: number; infra: number; research: number }
  /** TWh a year. */
  clean: number; fossil: number; fuelCap: number; efficiency: number
  /** Harvest in billion dollars at base prices, and the part lost to weather. */
  foodCap: number; harvest: number
  hunger: number
  support: number; capital: number; stability: number
  /** Export strength that slowly corrects a trade gap. */
  edge: number; exports: number; imports: number
  /** Levels of finished programmes, and programmes being built (months left). */
  level: Record<string, number>; building: { id: string; left: number; cost: number }[]
  /** Short effects that fade: on support (points) and on growth (yearly percent). */
  mood: Record<string, number>; drag: Record<string, number>
  low: number; since: number; falls: number
  aid: { to: number; left: number; cost: number }[]
  mediated: number; aidGiven: number
  aidIn: number; expect: number
  /** Memory of the monthly step. */
  trade0: number; momentum: number; foodLag: number; workers: number; moved: number; wars: number; net: number; blocked: number; deals: number
  /** What people are used to. */
  usedTax: number; usedSocial: number; usedHealth: number; usedSchools: number
  /** Change of the gap collected during the month. */
  push: number
}
/** A pair of countries that differs from its quiet starting relation. */
export type Tie = {
  rel: number; tension: number; rest: number; basis?: string
  deal: number; pact: number; sanction: number; war: number; goodwill: number; access: number; talked: number
}
export type News = { m: number; key: string; who: number; p?: Record<string, number | string>; tone: -1 | 0 | 1 }
export type Pending = { id: string; m: number; p: Record<string, number> }
export type GoalId = 'prosperity' | 'clean' | 'influence' | 'hunger'
export type Player = {
  i: number; goal: GoalId; years: number; target: GoalPart[]
  pending: Pending[]; result: '' | 'won' | 'lost' | 'fallen'; endM: number; seen: Record<string, number>
}
export type GoalPart = { key: string; from: number; to: number; now: number; down: boolean }
/** `usual` is the slow average that people are used to. `stock` is months of use. */
export type Market = { price: number; stock: number; usual: number; made: number; used: number; rest: number | null }
export type World = {
  version: number; seed: number; rng: number; m: number
  c: Country[]; ties: Record<string, Tie>
  fuel: Market; food: Market; cycle: number
  cleanCost: number; cleanTotal: number; emitted: number; temp: number; enso: number; ensoV: number
  /** The last tenth of a degree that was announced. */
  step: number
  news: News[]; player: Player | null
  /** One row for each January: metric -> one value for each country. */
  yearly: Record<string, number[][]>
  /** One value for each month. */
  world: Record<string, number[]>; mine: Record<string, number[]>
  why: Partial<Record<Metric, Cause[]>>[]
  totals: { warMonths: number; wars: number; falls: number; defaults: number }
}
