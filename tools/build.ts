// Merges the raw sources into data/world.json, and writes docs/figures.md. Every figure keeps its year and its mark.
import { readFileSync, writeFileSync } from 'node:fs'
import { SERIES } from './series.ts'

const raw = (n: string) => readFileSync('data/raw/' + n, 'utf8')
const json = (n: string) => JSON.parse(raw(n))
type Mark = 'r' | 'd' | 'e' // real, derived from real figures, estimated
type Fig = [value: number, mark: Mark, year: number]
const START = 2025

// --- World Bank -------------------------------------------------------------
/** Values outside these limits are source errors and are ignored. */
const LIMITS: Record<string, [number, number]> = { research: [0, 8], education: [0.1, 25], health: [0.1, 30], debt: [0, 350], revenue: [2, 120], expense: [2, 130], inflation: [-10, 2000] }
const wb: Record<string, Record<string, Record<number, number>>> = {}
for (const s of SERIES) {
  const t: Record<string, Record<number, number>> = wb[s.key] = {}
  for (const r of json(`wb-${s.code}.json`)[1]) if (r.value != null && r.countryiso3code && (!LIMITS[s.key] || (r.value >= LIMITS[s.key]![0] && r.value <= LIMITS[s.key]![1]))) (t[r.countryiso3code] ??= {})[+r.date] = +r.value
}
type Meta = { iso3: string; iso2: string; region: string; income: string; lat: number; lon: number }
const TERRITORIES = new Set('ABW ASM BMU CYM CHI CUW FRO GIB GRL GUM HKG IMN MAC MAF MNP NCL PRI PYF SXM TCA VGB VIR'.split(' '))
const metas: Meta[] = json('countries.json')[1]
  .filter((c: any) => c.region.id !== 'NA' && !TERRITORIES.has(c.id))
  .map((c: any) => ({ iso3: c.id, iso2: c.iso2Code, region: c.region.id, income: c.incomeLevel.id, lat: +c.latitude, lon: +c.longitude }))
if (!metas.some(m => m.iso3 === 'TWN')) metas.push({ iso3: 'TWN', iso2: 'TW', region: 'EAS', income: 'HIC', lat: 25.0, lon: 121.5 })
const FIX: Record<string, [number, number]> = { PSE: [31.9, 35.2], ISR: [31.8, 35.2] }
for (const m of metas) { const f = FIX[m.iso3]; if (f) [m.lat, m.lon] = f; if (!isFinite(m.lat) || (m.lat === 0 && m.lon === 0)) console.log('NO COORD', m.iso3) }
metas.sort((a, b) => a.iso3 < b.iso3 ? -1 : 1)
const income = (m: Meta) => m.income === 'INX' ? 'UMC' : m.income

// --- Our World in Data ------------------------------------------------------
function csv(name: string, keep: string[]) {
  const [head, ...rows] = raw(name).split(/\r?\n/)
  const cols = head!.split(','), at = keep.map(k => cols.indexOf(k)), ci = cols.indexOf('iso_code'), yi = cols.indexOf('year'), ni = cols.indexOf('country')
  if (at.some(i => i < 0)) throw new Error('missing column in ' + name)
  const out: Record<string, Record<number, (number | null)[]>> = {}
  for (const l of rows) {
    if (!l || l.includes('"')) continue
    const f = l.split(','), id = f[ni] === 'Kosovo' ? 'XKX' : f[ni] === 'World' ? 'WLD' : f[ci]!
    if (id) (out[id] ??= {})[+f[yi]!] = at.map(i => f[i] === '' ? null : +f[i]!)
  }
  return out
}
const co2 = csv('co2.csv', ['co2', 'coal_co2', 'oil_co2', 'gas_co2', 'population', 'gdp'])
const energy = csv('energy.csv', ['low_carbon_electricity', 'electricity_generation'])
const latest = (t: Record<number, (number | null)[]> | undefined, i: number, max = START): [number, number] | null => {
  for (let y = max; y >= 2012; y--) { const v = t?.[y]?.[i]; if (v != null) return [v, y] }
  return null
}

// --- Other sources ----------------------------------------------------------
const baci = json('baci.json') as { food: Record<string, number[]>; fuel: Record<string, number[]>; other: Record<string, number> }
const TWN = 'S19' // BACI names it "Other Asia, not elsewhere specified"
for (const g of [baci.food, baci.fuel]) if (g[TWN]) g.TWN = g[TWN]!
baci.other = Object.fromEntries(Object.entries(baci.other).map(([k, v]) => [k.replaceAll(TWN, 'TWN'), v]))
const euro = json('eurostat-debt.json')
const euDebt: Record<string, [number, number]> = {}
{
  const g = euro.dimension.geo.category.index, t = euro.dimension.time.category.index, nt = Object.keys(t).length
  for (const [geo, gi] of Object.entries<number>(g)) for (const [y, ti] of Object.entries<number>(t)) {
    const v = euro.value[gi * nt + ti]; if (v != null) euDebt[geo === 'EL' ? 'GR' : geo] = [v, +y]
  }
}
const oecdDebt: Record<string, [number, number]> = {}
for (const l of raw('oecd-debt.csv').split(/\r?\n/).slice(1)) { const c = l.split(','); if (c[5] && +c[4]! >= (oecdDebt[c[1]!]?.[1] ?? 0)) oecdDebt[c[1]!] = [+c[5], +c[4]!] }
const ideal: Record<string, [number, number]> = {}
for (const l of raw('ideal.csv').split('\n').slice(1)) { const f = l.split(','); if (f.length > 12) { const y = +f[2]! + 1945; if (y >= (ideal[f[12]!]?.[1] ?? 2012)) ideal[f[12]!] = [+f[4]!, y] } }

// --- Helpers ----------------------------------------------------------------
const median = (v: number[]) => { const s = [...v].sort((a, b) => a - b); return s.length ? s[s.length >> 1]! : NaN }
const last = (key: string, iso: string, min = 2015): [number, number] | null => {
  const t = wb[key]![iso]; if (!t) return null
  for (let y = START; y >= min; y--) if (t[y] != null) return [t[y]!, y]
  return null
}
/** Middle value of countries with the same income level: the fallback when nothing is published. */
const peer = (key: string, m: Meta) => median(metas.filter(o => income(o) === income(m)).map(o => last(key, o.iso3)?.[0]).filter((v): v is number => v != null))
function pick(key: string, m: Meta, min = 2015): Fig {
  const v = last(key, m.iso3, min)
  return v ? [v[0], 'r', v[1]] : [peer(key, m), 'e', START]
}
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))

const dist = (a: Pick<Meta, 'lat' | 'lon'>, b: Pick<Meta, 'lat' | 'lon'>) => { const r = Math.PI / 180, h = Math.sin((a.lat - b.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((a.lon - b.lon) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)) }

// --- Output in dollars, with an estimate when the World Bank has nothing recent ---
const ratioPool = metas.flatMap(m => {
  const g = co2[m.iso3]?.[2022], nom = wb.gdp![m.iso3]?.[2022]
  return g?.[5] && g[4] && nom ? [{ m, head: g[5] / g[4], ratio: nom / g[5] }] : []
})
function gdp(m: Meta): Fig {
  const v = last('gdp', m.iso3, 2019)
  if (v) return [v[0] / 1e9, 'r', v[1]]
  const g = co2[m.iso3], y = [2022, 2021, 2020].find(y => g?.[y]?.[5])
  if (y) {
    const head = g![y]![5]! / g![y]![4]!
    const far = (r: { m: Meta; head: number }) => dist(r.m, m) * (Math.abs(Math.log(r.head / head)) < Math.log(2.5) ? 1 : 1e3)
    const near = [...ratioPool].sort((a, b) => far(a) - far(b)).slice(0, 3)
    return [g![y]![5]! * median(near.map(n => n.ratio)) / 1e9, 'e', y]
  }
  const perHead = median(metas.filter(o => income(o) === income(m) && o.region === m.region).map(o => (last('gdp', o.iso3)?.[0] ?? NaN) / (last('pop', o.iso3)?.[0] ?? NaN)).filter(isFinite))
  return [perHead * (last('pop', m.iso3)?.[0] ?? 0) / 1e9, 'e', START]
}

/** Weather zones. They only decide which countries share a drought and how El Niño touches them. */
function zone(m: Meta): string {
  const { lat, lon, region } = m
  if (region === 'NAC' || (region !== 'NAC' && lon < -30 && lat > 40)) return 'northAmerica'
  if (region === 'LCN') return lat > 7.5 || (lat > 5 && lon > -62) ? 'centralAmerica' : lon < -66 && lat > -20 ? 'andes' : 'southCone'
  if (region === 'EAS') return lat < -9 || lon > 155 ? 'oceania' : lat > 22 ? 'eastAsia' : 'southEastAsia'
  if (region === 'SAS' || region === 'SAR') return 'southAsia'
  if (region === 'SSF') return lat < -11 ? 'southernAfrica' : lon > 28 ? 'eastAfrica' : 'westAfrica'
  if (region === 'MEA' || region === 'MNA') return lon > 60 ? 'southAsia' : lat > 34 && lon < 15 && lat < 37 ? 'mediterranean' : 'middleEast'
  if (m.iso3 === 'RUS' || lon > 44) return 'centralAsia'
  return lat < 44.5 ? 'mediterranean' : 'northEurope'
}

const F_COAL = 0.34, F_OIL = 0.265, F_GAS = 0.202 // Mt of CO2 for each TWh, IPCC default factors
const out = metas.filter(m => last('pop', m.iso3) || co2[m.iso3]).map(m => {
  const id = m.iso3, f: Record<string, Fig> = {}
  const p = last('pop', id), pc = latest(co2[id], 4)
  f.pop = p ? [p[0] / 1e6, 'r', p[1]] : [pc![0] / 1e6, 'r', pc![1]]
  f.young = pick('young', m); f.old = pick('old', m); f.births = pick('births', m); f.deaths = pick('deaths', m)
  if (id === 'TWN') for (const k of ['young', 'old', 'births', 'deaths'] as const) { // closest published peers by region and income
    f[k] = [median(['JPN', 'KOR', 'SGP'].map(o => last(k, o)![0])), 'e', START]
  }
  const pg = last('popGrowth', id)
  f.popGrowth = pg ? [pg[0], 'r', pg[1]] : [(pc![0] / co2[id]![pc![1] - 1]![4]! - 1) * 100, 'd', pc![1]]
  f.gdp = gdp(m)
  const past = [2015, 2016, 2017, 2018, 2019, 2022, 2023, 2024, 2025].map(y => wb.growth![id]?.[y]).filter((v): v is number => v != null)
  f.growth = past.length >= 5 ? [median(past), 'd', START] : [peer('growth', m), 'e', START]

  const b = baci.food[id] ?? [0, 0], fu = baci.fuel[id] ?? [0, 0, 0, 0]
  f.foodX = [b[0]!, 'r', 2024]; f.foodM = [b[1]!, 'r', 2024]
  f.fuelX = [fu[1]!, 'd', 2024]; f.fuelM = [fu[3]!, 'd', 2024]
  const c = co2[id], cy = [2025, 2024, 2023].find(y => c?.[y]?.[0] != null)
  if (cy) {
    const [tot, coal, oil, gas] = c![cy]!
    f.co2 = [tot!, 'r', cy]
    const parts = (coal ?? 0) / F_COAL + (oil ?? 0) / F_OIL + (gas ?? 0) / F_GAS
    f.fossil = parts > 0 ? [parts, 'd', cy] : [tot! / 0.27, 'd', cy]
  } else {
    const near = metas.filter(o => income(o) === income(m)).map(o => (latest(co2[o.iso3], 0)?.[0] ?? NaN) / (last('pop', o.iso3)?.[0] ?? NaN) * 1e6).filter(isFinite)
    f.co2 = [median(near) * f.pop[0], 'e', START]; f.fossil = [f.co2[0] / 0.27, 'e', START]
  }
  const cl = latest(energy[id], 0), el = latest(energy[id], 1)
  f.elec = el ? [el[0], 'r', el[1]] : [f.fossil[0] * 0.12, 'e', START]
  f.clean = cl ? [cl[0], 'r', cl[1]] : [f.elec[0] * 0.1, 'e', START]

  // Trade in goods and services. BACI goods are the fallback.
  let gx = b[0]! + fu[0]!, gm = b[1]! + fu[2]!
  for (const [k, v] of Object.entries(baci.other)) { if (k.startsWith(id + '>')) gx += v; if (k.endsWith('>' + id)) gm += v }
  const share = (key: 'exports' | 'imports', goods: number): Fig => {
    const v = last(key, id, 2019), g = v && wb.gdp![id]?.[v[1]]
    if (v && g) return [v[0] / g * f.gdp![0], v[1] >= 2024 ? 'r' : 'd', v[1]]
    return goods > 0 ? [Math.min(goods * 1.15, f.gdp![0] * 0.9), 'd', 2024] : [f.gdp![0] * 0.4, 'e', START]
  }
  f.exports = share('exports', gx); f.imports = share('imports', gm)

  f.inflation = pick('inflation', m, 2023); f.unemployment = pick('unemployment', m, 2019)
  f.education = pick('education', m); f.health = pick('health', m); f.research = pick('research', m)
  f.stability = pick('stability', m); f.hunger = pick('hunger', m)
  if (f.hunger[1] === 'e' && income(m) === 'HIC') f.hunger[0] = 2.5
  const farm = last('farm', id, 2015), fg = farm && wb.gdp![id]?.[farm[1]]
  f.farm = farm && fg ? [farm[0] / fg * f.gdp[0], farm[1] >= 2024 ? 'r' : 'd', farm[1]]
    : [f.gdp[0] * median(metas.filter(o => income(o) === income(m)).map(o => (last('farm', o.iso3)?.[0] ?? NaN) / (last('gdp', o.iso3)?.[0] ?? NaN)).filter(isFinite)), 'e', START]

  const eu = euDebt[m.iso2] ?? oecdDebt[id], debt = last('debt', id, 2012), ext = last('extDebt', id, 2020)
  if (eu) f.debt = [eu[0], 'r', eu[1]]
  else if (debt) f.debt = [debt[0], 'r', debt[1]]
  else {
    const base = peer('debt', m), e = ext ? ext[0] / 1e9 / f.gdp[0] * 100 : 0
    f.debt = [clamp(Math.max(base, e + 15), 5, 180), 'e', START]
  }
  // The published budget is central government only. Schools and hospitals are often paid by regions.
  // When the lines do not fit, both sides are raised by the same amount, so the real balance is kept.
  const rev = pick('revenue', m), exp = pick('expense', m)
  const balance = rev[1] === 'r' && exp[1] === 'r' ? clamp(wb.revenue![id]![exp[2]] != null ? wb.revenue![id]![exp[2]]! - exp[0] : rev[0] - exp[0], -12, 12) : -2.5
  const least = f.health[0] + f.education[0] + 7
  const spend = clamp(Math.max(exp[0], least), 10, 65)
  f.expense = [spend, exp[1] === 'e' ? 'e' : spend === exp[0] ? 'r' : 'd', exp[2]]
  f.revenue = [spend + balance, rev[1] === 'e' || exp[1] === 'e' ? 'e' : rev[1] === 'r' && Math.abs(spend + balance - rev[0]) < 1e-9 ? 'r' : 'd', rev[2]]
  const h5 = wb.old![id], p5 = wb.pop![id]
  f.oldGrowth = h5?.[2020] && p5?.[2020] ? [((h5[2025]! * p5[2025]!) / (h5[2020] * p5[2020]) - 1) * 20, 'd', 2025] : [3, 'e', START]
  const c5 = energy[id]?.[2020]?.[0] ?? null
  f.cleanAdded = c5 != null && cl ? [Math.max(0, (cl[0] - c5) / Math.max(1, cl[1] - 2020)), 'd', cl[1]] : [f.clean[0] * 0.02, 'e', START]
  const ip = ideal[id]
  f.ideal = ip ? [ip[0], 'r', ip[1]] : [NaN, 'e', START]
  return { iso3: id, iso2: m.iso2, region: m.region, lat: m.lat, lon: m.lon, zone: zone(m), f }
})
// Without UN votes: the middle value of the region.
for (const c of out) if (!isFinite(c.f.ideal![0])) c.f.ideal![0] = median(out.filter(o => o.region === c.region && isFinite(o.f.ideal![0])).map(o => o.f.ideal![0]))

// --- Who buys from whom ------------------------------------------------------
// Goods without fuel and food, scaled until rows match exports and columns match imports.
const n = out.length, T = new Float64Array(n * n), idx = Object.fromEntries(out.map((c, i) => [c.iso3, i]))
for (const [k, v] of Object.entries(baci.other)) { const [a, b] = k.split('>'); const i = idx[a!], j = idx[b!]; if (i != null && j != null && i !== j) T[i * n + j]! += v }
const rowGoal = out.map(c => { const fu = baci.fuel[c.iso3]?.[0] ?? 0; return Math.max(c.f.exports![0] - fu - c.f.foodX![0], c.f.exports![0] * 0.1) })
const colGoal = out.map(c => { const fu = baci.fuel[c.iso3]?.[2] ?? 0; return Math.max(c.f.imports![0] - fu - c.f.foodM![0], c.f.imports![0] * 0.2) })
const noTrade: string[] = []
for (let i = 0; i < n; i++) {
  let r = 0, c = 0
  for (let j = 0; j < n; j++) { r += T[i * n + j]!; c += T[j * n + i]! }
  if (r === 0 || c === 0) noTrade.push(out[i]!.iso3)
  for (let j = 0; j < n; j++) if (i !== j) { // no row: use size and distance
    if (r === 0) T[i * n + j]! += out[j]!.f.gdp![0] / (dist(out[i]!, out[j]!) + 200)
    if (c === 0) T[j * n + i]! += out[j]!.f.gdp![0] / (dist(out[i]!, out[j]!) + 200)
  }
}
const sum = (v: number[]) => v.reduce((a, b) => a + b, 0)
const scale = sum(rowGoal) / sum(colGoal)
console.log('imports scaled by', scale.toFixed(4), 'no BACI row:', noTrade.join(' '))
for (let it = 0; it < 200; it++) {
  for (let i = 0; i < n; i++) { let s = 0; for (let j = 0; j < n; j++) s += T[i * n + j]!; const k = s ? rowGoal[i]! / s : 0; for (let j = 0; j < n; j++) T[i * n + j]! *= k }
  for (let j = 0; j < n; j++) { let s = 0; for (let i = 0; i < n; i++) s += T[i * n + j]!; const k = s ? colGoal[j]! * scale / s : 0; for (let i = 0; i < n; i++) T[i * n + j]! *= k }
}
// For each buyer: list of [seller, share in 1/100000]. Tiny shares are dropped.
const buys = out.map((_, j) => {
  let s = 0; for (let i = 0; i < n; i++) s += T[i * n + j]!
  const row: number[] = []
  for (let i = 0; i < n; i++) { const w = Math.round(T[i * n + j]! / s * 1e5); if (w > 0) row.push(i, w) }
  return { total: +s.toFixed(4), row }
})

const round = (v: number) => +v.toPrecision(5)
const keys = Object.keys(out[0]!.f)
writeFileSync('data/world.json', JSON.stringify({
  keys, countries: out.map(c => ({ ...c, f: keys.map(k => round(c.f[k]![0])), m: keys.map(k => c.f[k]![1]).join(''), y: keys.map(k => c.f[k]![2] - 2000) })), buys,
}).replaceAll('},{', '},\n{'))
// Real past, used only by the simulator report.
const total = (key: string, y: number) => sum(out.map(c => wb[key]![c.iso3]?.[y] ?? 0))
const W = 'WLD', span = Array.from({ length: 11 }, (_, i) => 2015 + i)
const world = (t: ReturnType<typeof csv>, i: number, y: number) => t.WLD?.[y]?.[i] ?? null
writeFileSync('data/trends.json', JSON.stringify({
  years: span, growth: span.map(y => wb.growth![W]?.[y] ?? null), pop: span.map(y => +(total('pop', y) / 1e6).toFixed(1)),
  co2: span.map(y => world(co2, 0, y)), clean: span.map(y => world(energy, 0, y)), elec: span.map(y => world(energy, 1, y)),
  hunger: span.map(y => wb.hunger![W]?.[y] ?? null), inflation: span.map(y => wb.inflation![W]?.[y] ?? null),
  byCountry: Object.fromEntries(out.map(c => [c.iso3, span.map(y => { const g = wb.growth![c.iso3]?.[y]; return g == null ? null : +g.toFixed(2) })])),
}))

const name = (iso2: string) => new Intl.DisplayNames(['en'], { type: 'region' }).of(iso2)
const cell = (f: Fig) => `${round(f[0])}${f[1] === 'r' ? '' : f[1] === 'd' ? '~' : '?'} ${String(f[2]).slice(2)}`
writeFileSync('docs/figures.md', `# Starting figures\n\nWritten by the data builder. Each cell is a value, a mark and a year (\`25\` is 2025).\nNo mark: published figure. \`~\`: derived from published figures. \`?\`: estimate. Units and sources are in [data.md](data.md).\n\n| Country | ${keys.join(' | ')} |\n|${'---|'.repeat(keys.length + 1)}\n${out.map(c => `| ${name(c.iso2)} (${c.iso3}) | ${keys.map(k => cell(c.f[k]!)).join(' | ')} |`).join('\n')}\n`)
const est = Object.fromEntries(keys.map(k => [k, ['r', 'd', 'e'].map(t => out.filter(c => c.f[k]![1] === t).length).join('/')]))
console.log(n, 'countries; real/derived/estimated', est)
console.log(JSON.stringify(Object.fromEntries(['gdp','pop','co2','fossil','clean','elec','foodX','foodM','fuelX','fuelM','exports','imports','farm'].map(k => [k, +sum(out.map(c => c.f[k]![0])).toFixed(0)]))))
for (const i of ['BRA', 'JPN', 'NGA', 'CHN', 'USA', 'DEU', 'TWN', 'PRK', 'VEN', 'ERI', 'SAU', 'IND', 'UKR', 'TUV']) { const c = out[idx[i]!]!; console.log(i, c.zone, keys.map(k => k + '=' + cell(c.f[k]!)).join(' ')) }
const zones: Record<string, string[]> = {}; for (const c of out) (zones[c.zone] ??= []).push(c.iso3); console.log(Object.entries(zones).map(([k, v]) => k + ': ' + v.join(' ')).join('\n'))

// --- Codes that join the map shapes to the countries --------------------------
const codes = (json('baci.json') as { codes: Record<string, string> }).codes, ids: Record<string, string> = {}
for (const [num, iso] of Object.entries(codes)) if (idx[iso] != null) ids[num.padStart(3, '0')] = iso
// BACI uses its own numbers for some countries, and has none for a few small ones.
Object.assign(ids, { '250': 'FRA', '840': 'USA', '356': 'IND', '578': 'NOR', '756': 'CHE', '158': 'TWN', '438': 'LIE', '492': 'MCO', '056': 'BEL', '442': 'LUX', '729': 'SDN', '728': 'SSD', '710': 'ZAF', '072': 'BWA', '426': 'LSO', '516': 'NAM', '748': 'SWZ', '380': 'ITA', '674': 'SMR', '020': 'AND' })
const atlas = JSON.parse(readFileSync('node_modules/world-atlas/countries-50m.json', 'utf8')).objects.countries.geometries as { id?: string; properties: { name: string } }[]
const drawn = new Set(atlas.map(g => g.properties.name === 'Kosovo' ? 'XKX' : ids[g.id ?? '']))
console.log('no shape:', out.filter(c => !drawn.has(c.iso3)).map(c => c.iso3).join(' '))
writeFileSync('data/map-ids.json', JSON.stringify(ids))
