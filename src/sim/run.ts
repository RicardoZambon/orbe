// Runs the world without a player. Usage: npm run sim -- [runs] [years]
import { readFileSync, writeFileSync } from 'node:fs'
import { INFO, N, P, gdp, newGame, perHead, pop, tick, worldNow, emissions, energyUse, type World } from '../engine/index.ts'

const runs = +(process.argv[2] ?? 12), years = +(process.argv[3] ?? 30)
const trends = JSON.parse(readFileSync('data/trends.json', 'utf8'))
const t0 = Date.now(), q = (v: number[], p: number) => [...v].sort((a, b) => a - b)[Math.min(v.length - 1, Math.floor(p * v.length))]!
const f = (v: number, d = 1) => v.toFixed(d)
type Row = ReturnType<typeof worldNow> & { temp: number; fuel: number; food: number }
const table: Row[][] = [], ends: World[] = [], problems: string[] = []
let worst = 0
const falls = new Float64Array(N), shrink = new Float64Array(N), fuelRange: number[] = [], foodRange: number[] = [], recess: number[] = []
for (let s = 0; s < runs; s++) {
  const w = newGame(1000 + s * 77, null), rows: Row[] = []
  const snap = () => rows.push({ ...worldNow(w), temp: w.temp, fuel: w.fuel.price, food: w.food.price })
  snap(); let last = worldNow(w).gdp
  for (let m = 0; m < years * 12; m++) {
    tick(w)
    fuelRange.push(w.fuel.price); foodRange.push(w.food.price)
    if (w.m % 12 === 0) {
      snap(); const g = worldNow(w).gdp; if (g < last) recess.push(1); last = g
      // The world must add up: sold abroad equals bought abroad, apart from what goes in and out of world stocks.
      let x = 0, y = 0, stock = 0
      for (let i = 0; i < N; i++) { x += w.c[i]!.exports; y += w.c[i]!.imports; stock += w.c[i]!.net }
      worst = Math.max(worst, Math.abs(x - y - stock) / x)
    }
    for (let i = 0; i < N; i++) { const c = w.c[i]!; for (const v of [c.potential, c.debt, c.support, c.hunger, c.young, c.clean, c.fossil, c.inflation, c.edge]) if (!Number.isFinite(v) || v < -5) { problems.push(`${INFO[i]!.iso3} m${m} ${v}`); break } }
    if (problems.length > 5) break
  }
  w.c.forEach((c, i) => { falls[i]! += c.falls; if (perHead(c) < INFO[i]!.f.gdp! / INFO[i]!.f.pop! * 1000 * 0.8) shrink[i]!++ })
  table.push(rows); ends.push(w)
}
const mean = (y: number, k: keyof Row) => table.reduce((s, r) => s + r[y]![k], 0) / runs
const out: string[] = []
const say = (s = '') => { out.push(s); console.log(s) }
say(`# Simulation report\n\n${runs} runs of ${years} years without a player.\n`)
say('| Year | Output (T$) | Growth %/y | People (B) | CO2 (Gt) | Clean % | Hunger % | Support | Debt % | Fuel | Food | Warming | Wars |\n|---|---|---|---|---|---|---|---|---|---|---|---|---|')
for (let y = 0; y <= years; y += y < 5 ? 1 : 5) say(`| ${P.startYear + y} | ${f(mean(y, 'gdp') / 1000)} | ${y ? f((Math.pow(mean(y, 'gdp') / mean(y < 6 ? y - 1 : y - 5, 'gdp'), 1 / (y < 6 ? 1 : 5)) - 1) * 100, 2) : ''} | ${f(mean(y, 'pop') / 1000, 2)} | ${f(mean(y, 'co2') / 1000)} | ${f(mean(y, 'share'))} | ${f(mean(y, 'hunger'))} | ${f(mean(y, 'support'))} | ${f(mean(y, 'debt'))} | ${f(mean(y, 'fuel'), 2)} | ${f(mean(y, 'food'), 2)} | ${f(mean(y, 'temp'), 2)} | ${f(mean(y, 'wars'), 2)} |`)
say(`\nTrade error (share of world trade): ${worst.toExponential(1)}. Broken numbers: ${problems.length} ${problems.join('; ')}`)
say(`Fuel price, 5th to 95th percentile: ${f(q(fuelRange, .05), 2)} to ${f(q(fuelRange, .95), 2)}. Food price: ${f(q(foodRange, .05), 2)} to ${f(q(foodRange, .95), 2)}. Years when world output shrank: ${recess.length} of ${runs * years}.`)
const sum = (k: keyof World['totals']) => ends.reduce((s, w) => s + w.totals[k], 0) / runs
say(`For each run: ${f(sum('wars'))} wars, ${f(sum('falls'))} fallen governments (${f(sum('falls') / N, 2)} for each country), ${f(sum('defaults'))} debt restructurings.`)
const bad = INFO.filter((_, i) => shrink[i]! / runs > 0.8).map(c => c.iso3)
say(`Countries poorer by 20% or more in over 80% of runs: ${bad.join(' ') || 'none'}. Governments that fall most: ${INFO.map((c, i) => [c.iso3, falls[i]! / runs] as const).sort((a, b) => b[1] - a[1]).slice(0, 8).map(x => x[0] + ' ' + f(x[1])).join(', ')}.`)

say('\n## First five years against 2015-2025\n\n| | Real past | Model |\n|---|---|---|')
const T = trends, last = (a: (number | null)[]) => a.filter(v => v != null) as number[]
const yearly = (a: number[], n: number) => (Math.pow(a[a.length - 1]! / a[a.length - 1 - n]!, 1 / n) - 1) * 100, model = (k: keyof Row) => (Math.pow(mean(5, k) / mean(0, k), 1 / 5) - 1) * 100
if (years >= 5) {
  say(`| World growth, % a year (past: without 2020 and 2021) | ${f(last(T.growth.filter((_: number, i: number) => i !== 5 && i !== 6)).reduce((a, b) => a + b, 0) / 9, 2)} | ${f(model('gdp'), 2)} |`)
  say(`| People, % a year | ${f(yearly(T.pop, 5), 2)} | ${f(model('pop'), 2)} |`)
  say(`| Fossil CO2, % a year | ${f(yearly(T.co2, 10), 2)} | ${f(model('co2'), 2)} |`)
  say(`| Clean power added, TWh a year | ${f((T.clean[10] - T.clean[5]) / 5, 0)} | ${f((mean(5, 'clean') - mean(0, 'clean')) / 5, 0)} |`)
  say(`| Hunger, change in points a year | ${f((last(T.hunger).at(-1)! - T.hunger[0]) / 9, 2)} | ${f((mean(5, 'hunger') - mean(0, 'hunger')) / 5, 2)} |`)
}
const pick = ['BRA', 'JPN', 'NGA', 'USA', 'CHN', 'IND', 'DEU', 'SAU', 'ETH', 'VEN', 'UKR', 'TUV']
say('\n## Some countries (middle run)\n\n| | Growth/y first 5 | real 2015-25 | Growth/y all | Income per head x | People x | Debt % | Hunger from | to | Clean % from | to | CO2 x | Support | Jobless | Inflation | Falls |\n|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|')
for (const id of pick) {
  const i = INFO.findIndex(c => c.iso3 === id), med = (g: (w: World) => number) => q(ends.map(g), 0.5), b = INFO[i]!.f
  const past = (T.byCountry[id] as (number | null)[]).filter((v, k) => v != null && k !== 5 && k !== 6) as number[]
  say(`| ${id} | ${f(med(w => (Math.pow(w.yearly.gdp![5]![i]! / b.gdp!, 0.2) - 1) * 100))} | ${f(past.reduce((a, c) => a + c, 0) / past.length)} | ${f(med(w => (Math.pow(gdp(w.c[i]!) / b.gdp!, 1 / years) - 1) * 100))} | ${f(med(w => perHead(w.c[i]!) / (b.gdp! / b.pop! * 1000)), 2)} | ${f(med(w => pop(w.c[i]!) / b.pop!), 2)} | ${f(med(w => w.c[i]!.debt / gdp(w.c[i]!) * 100), 0)} | ${b.hunger} | ${f(med(w => w.c[i]!.hunger))} | ${f(b.clean! / (b.clean! + .4 * b.fossil!) * 100, 0)} | ${f(med(w => w.c[i]!.clean / energyUse(w.c[i]!) * 100), 0)} | ${f(med(w => emissions(w.c[i]!, i) / b.co2!), 2)} | ${f(med(w => w.c[i]!.support), 0)} | ${f(med(w => w.c[i]!.unemployment))} | ${f(med(w => w.c[i]!.inflation))} | ${f(falls[i]! / runs)} |`)
}
console.log(`\n${((Date.now() - t0) / 1000).toFixed(1)} s`)
if (process.argv[4] === 'write') writeFileSync('docs/simulation.md', out.join('\n') + '\n')
if (problems.length || worst > 1e-6) process.exitCode = 1
