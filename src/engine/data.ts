import raw from '../../data/world.json' with { type: 'json' }
import { BLOCS, DISPUTES } from '../../data/groups.ts'

export type Mark = 'r' | 'd' | 'e'
type Row = { iso3: string; iso2: string; region: string; lat: number; lon: number; zone: string; f: number[]; m: string; y: number[] }
const KEYS = raw.keys as string[]
const rows = raw.countries as Row[]
export const N = rows.length
export type Info = {
  i: number; iso3: string; iso2: string; region: string; lat: number; lon: number; zone: string
  f: Record<string, number>; blocs: string[]
}
export const INFO: Info[] = rows.map((r, i) => ({
  i, iso3: r.iso3, iso2: r.iso2, region: r.region, lat: r.lat, lon: r.lon, zone: r.zone,
  f: Object.fromEntries(KEYS.map((k, n) => [k, r.f[n]!])), blocs: BLOCS.filter(b => b.members.includes(r.iso3)).map(b => b.id),
}))
export const INDEX: Record<string, number> = Object.fromEntries(rows.map((r, i) => [r.iso3, i]))
export const figure = (i: number, key: string) => { const n = KEYS.indexOf(key), r = rows[i]!; return { value: r.f[n]!, mark: r.m[n] as Mark, year: 2000 + r.y[n]! } }
export const FIGURE_KEYS = KEYS
export const ZONES = [...new Set(rows.map(r => r.zone))].sort()

/** For each buyer: total yearly imports without fuel and food, sellers, and the share of each seller. */
export const BUYS = raw.buys.map(b => {
  const n = b.row.length / 2, from = new Int32Array(n), share = new Float64Array(n)
  let s = 0
  for (let k = 0; k < n; k++) { from[k] = b.row[k * 2]!; s += share[k] = b.row[k * 2 + 1]! }
  for (let k = 0; k < n; k++) share[k]! /= s
  return { total: b.total, from, share }
})

export const key = (a: number, b: number) => a < b ? a + '_' + b : b + '_' + a
export function distance(a: number, b: number): number {
  const p = INFO[a]!, q = INFO[b]!, r = Math.PI / 180
  const h = Math.sin((p.lat - q.lat) * r / 2) ** 2 + Math.cos(p.lat * r) * Math.cos(q.lat * r) * Math.sin((p.lon - q.lon) * r / 2) ** 2
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)))
}

const tradeKind = new Set(BLOCS.filter(b => b.kind === 'trade').map(b => b.id))
/** Share of the trade of `a` that is with `b`, both directions. */
export const DEPEND = new Float64Array(N * N)
{
  const sells = new Float64Array(N)
  BUYS.forEach(b => b.from.forEach((s, k) => { sells[s]! += b.total * b.share[k]! }))
  BUYS.forEach((b, i) => b.from.forEach((s, k) => {
    const v = b.total * b.share[k]!
    DEPEND[i * N + s]! += v / (b.total + sells[i]! + 1e-9); DEPEND[s * N + i]! += v / (sells[s]! + BUYS[s]!.total + 1e-9)
  }))
}
/** Starting relation of a pair as causes: votes in the UN, shared blocs, trade, distance. */
export function baseCauses(a: number, b: number): [string, number][] {
  const p = INFO[a]!, q = INFO[b]!
  const shared = p.blocs.filter(x => q.blocs.includes(x)).length
  return [
    ['votes', Math.max(-32, 28 - 17 * Math.abs(p.f.ideal! - q.f.ideal!))],
    ['bloc', Math.min(24, shared * 13)],
    ['trade', Math.min(14, 60 * (DEPEND[a * N + b]! + DEPEND[b * N + a]!))],
    ['near', p.region === q.region ? 4 : 0],
  ]
}
export const BASE_REL = new Float32Array(N * N)
export const SAME_MARKET = new Uint8Array(N * N)
for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) if (a !== b) {
  BASE_REL[a * N + b] = baseCauses(a, b).reduce((s, x) => s + x[1], 0)
  SAME_MARKET[a * N + b] = INFO[a]!.blocs.some(x => tradeKind.has(x) && INFO[b]!.blocs.includes(x)) ? 1 : 0
}
export const STARTING_DISPUTES = DISPUTES.map(d => ({ ...d, a: INDEX[d.a]!, b: INDEX[d.b]! }))
export { BLOCS }
