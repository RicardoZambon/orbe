import { computed, customRef, reactive, ref, shallowRef } from 'vue'
import { BASE, INFO, clamp, emissions, energyUse, foodPrice, gdp, goalValue, key, load, newGame, perHead, pop, relation, reply, save, sumOf, tick, valueOf, watchOn, DEPEND, N, type Cause, type GoalId, type Metric, type News, type World } from '../engine/index.ts'
import { T, type Lang } from './texts.ts'

// --- Browser storage. It can be missing when the file is opened from disk. ---
const disk = {
  get(k: string) { try { return localStorage.getItem('orbe.' + k) } catch { return null } },
  set(k: string, v: string) { try { localStorage.setItem('orbe.' + k, v); return true } catch { return false } },
}
async function pack(text: string): Promise<string> {
  if (typeof CompressionStream === 'undefined') return text
  const b = new Uint8Array(await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer())
  let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192))
  return 'gz:' + btoa(s)
}
async function unpack(text: string): Promise<string> {
  if (!text.startsWith('gz:')) return text
  const b = Uint8Array.from(atob(text.slice(3)), c => c.charCodeAt(0))
  return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).text()
}

// --- State -------------------------------------------------------------------
export type Tab = 'home' | 'budget' | 'energy' | 'food' | 'people' | 'trade' | 'world' | 'globe'
export const TABS: Tab[] = ['home', 'budget', 'energy', 'food', 'people', 'trade', 'world', 'globe']
export const LAYERS = ['relation', 'support', 'perHead', 'growth', 'cleanShare', 'co2Head', 'hunger', 'food', 'tension', 'partner'] as const
export type Layer = typeof LAYERS[number]
export const ui = reactive({
  lang: (disk.get('lang') ?? ((typeof navigator !== 'undefined' && navigator.language || 'pt').startsWith('pt') ? 'pt' : 'en')) as Lang,
  screen: 'start' as 'start' | 'game', tab: 'home' as Tab, layer: 'perHead' as Layer, pick: -1, speed: 0, last: 1, menu: false, about: false, toast: '',
  guide: -1, touched: false, endSeen: false, hasAuto: !!disk.get('auto'),
})
export const world = shallowRef<World>(newGame(2026, null))
/** Grows after every change of the world. Views read it, so they follow a world that is not reactive itself. */
export const beat = ref(0)
export const touch = () => { beat.value++ }
/** A view on an object that changes inside. A `computed` would hide the change, because the object stays the same. */
export const live = <V>(get: () => V) => customRef<V>(() => ({ get, set() {} }))
export const w = () => { void beat.value; return world.value }
export const me = computed(() => w().player?.i ?? -1)

// --- Words and numbers ---------------------------------------------------------
export function t(k: string, p?: Record<string, string | number>): string {
  const e = T[k]; let s = e ? e[ui.lang === 'pt' ? 0 : 1] : k
  if (p) for (const x in p) s = s.replaceAll('{' + x + '}', String(p[x]))
  return s
}
const names = { pt: new Intl.DisplayNames(['pt-BR'], { type: 'region' }), en: new Intl.DisplayNames(['en'], { type: 'region' }) }
const FIX: Record<string, [string, string]> = { PS: ['Palestina', 'Palestine'], MM: ['Mianmar', 'Myanmar'], CD: ['R. D. do Congo', 'DR Congo'], CG: ['Congo', 'Congo'], HK: ['Hong Kong', 'Hong Kong'], AE: ['Emirados Árabes', 'UAE'], CF: ['República Centro-Africana', 'Central African Republic'] }
export const name = (i: number) => { const iso = INFO[i]?.iso2; return iso ? FIX[iso]?.[ui.lang === 'pt' ? 0 : 1] ?? names[ui.lang].of(iso) ?? iso : '' }
const locale = () => ui.lang === 'pt' ? 'pt-BR' : 'en-US'
export const num = (v: number, d = 1) => (Math.abs(v) < 0.5 * 10 ** -d ? 0 : v).toLocaleString(locale(), { minimumFractionDigits: d, maximumFractionDigits: d })
export const signed = (v: number, d = 1) => (v > 0.5 * 10 ** -d ? '+' : '') + num(v, d)
export const pct = (v: number, d = 1) => num(v, d) + '%'
export function money(bn: number): string {
  const a = Math.abs(bn), pt = ui.lang === 'pt'
  if (a >= 1000) return `US$ ${num(bn / 1000, a >= 10000 ? 1 : 2)} ${pt ? 'tri' : 'T'}`
  if (a >= 1) return `US$ ${num(bn, a >= 100 ? 0 : 1)} ${pt ? 'bi' : 'bn'}`
  return `US$ ${num(bn * 1000, a >= 0.1 ? 0 : 1)} ${pt ? 'mi' : 'M'}`
}
export const people = (m: number) => { const pt = ui.lang === 'pt'; return m >= 1000 ? `${num(m / 1000, 2)} ${pt ? 'bi' : 'B'}` : m >= 1 ? `${num(m, 1)} ${pt ? 'mi' : 'M'}` : `${num(m * 1000, m >= 0.1 ? 0 : 1)} ${pt ? 'mil' : 'k'}` }
export function month(m: number): string {
  const d = new Date(Date.UTC(2026, m, 1))
  return d.toLocaleDateString(locale(), { month: 'short', year: 'numeric', timeZone: 'UTC' }).replace(' de ', ' ').replace('.', '')
}
/** How to write each value. `good` says which direction is good: 1 up, -1 down, 0 neither. */
export const FORMAT: Record<string, { f: (v: number) => string; good: 1 | -1 | 0 }> = {
  perHead: { f: v => 'US$ ' + num(v, 0), good: 1 }, gdp: { f: money, good: 1 }, unemployment: { f: v => pct(v), good: -1 }, cleanShare: { f: v => pct(v), good: 1 }, co2: { f: v => num(v, v < 10 ? 2 : 0) + ' Mt', good: -1 }, co2Head: { f: v => num(v, 1) + ' t', good: -1 },
  influence: { f: v => num(v), good: 1 }, support: { f: v => pct(v, 0), good: 1 }, hunger: { f: v => v <= 2.55 ? '< 2,5%'.replace(',', ui.lang === 'pt' ? ',' : '.') : pct(v), good: -1 }, worldHunger: { f: v => pct(v, 2), good: -1 }, aid: { f: v => pct(v, 2), good: 1 },
  growth: { f: v => signed(v) + '%', good: 1 }, inflation: { f: v => pct(v), good: -1 }, balance: { f: v => signed(v) + '%', good: 1 }, debt: { f: v => pct(v, 0), good: -1 }, food: { f: v => signed(v, 0) + '%', good: -1 }, fuel: { f: v => signed(v, 0) + '%', good: -1 },
  pop: { f: people, good: 0 }, stability: { f: v => num(v, 0), good: 1 }, exports: { f: money, good: 1 }, imports: { f: money, good: 0 }, relation: { f: v => signed(v, 0), good: 1 }, tension: { f: v => num(v, 0), good: -1 }, partner: { f: v => pct(v), good: 1 },
}
export const show = (k: string, v: number) => FORMAT[k]?.f(v) ?? num(v)
export const value = (i: number, m: Metric) => valueOf(w(), i, m)
/** The monthly swing of the economy is shown apart, so that growth reads as a yearly pace. */
export const causes = (i: number, m: Metric): Cause[] => { const l = w().why[i]?.[m] ?? []; return m === 'growth' ? l.filter(c => c[0] !== 'cycle') : l }

/** Value of a map layer for one country. */
export function layerValue(l: Layer, i: number): number {
  const x = w(), c = x.c[i]!, my = me.value
  switch (l) {
    case 'relation': return my < 0 || my === i ? NaN : relation(x, my, i)
    case 'partner': return my < 0 || my === i ? NaN : DEPEND[my * N + i]! * 100
    case 'support': return c.support
    case 'perHead': return perHead(c)
    case 'growth': return sumOf(x.why[i]?.growth?.filter(k => k[0] !== 'cycle'))
    case 'cleanShare': return c.clean / energyUse(c) * 100
    case 'co2Head': return emissions(c, i) / pop(c)
    case 'hunger': return c.hunger
    case 'food': return foodPrice(x, i)
    case 'tension': { let top = 0; for (const [k, tie] of tense.value) if (k[0] === i || k[1] === i) top = Math.max(top, tie.war ? 100 : tie.tension); return top }
  }
}
export const tense = computed(() => {
  const x = w()
  return Object.entries(x.ties).filter(e => e[1].tension > 12 || e[1].war).map(([k, tie]) => [k.split('_').map(Number) as [number, number], tie] as const).sort((a, b) => (b[1].war ? 200 : b[1].tension) - (a[1].war ? 200 : a[1].tension))
})

export function newsText(n: News): string {
  const p: Record<string, string> = { who: n.who >= 0 ? name(n.who) : '' }
  for (const k in n.p) { const v = n.p[k]!; p[k] = k === 'with' || k === 'other' || k === 'from' ? name(+v) : k === 'zone' ? t('z.' + v) : k === 'programme' ? t('p.' + v) : k === 'people' ? people(+v) : typeof v === 'number' ? num(v, v % 1 ? 1 : 0) : String(v) }
  return t('n.' + n.key, p)
}
export function eventText(id: string, q: Record<string, number>): string {
  const p: Record<string, string> = {}
  for (const k in q) p[k] = k === 'with' || k === 'from' ? name(q[k]!) : k === 'people' ? people(q[k]!) : num(q[k]!, q[k]! % 1 ? 1 : 0)
  return t('et.' + id, p)
}

/** The most unusual facts of a country, compared with the rest of the world. */
export function briefing(i: number): { key: string; n: string }[] {
  const f = INFO[i]!.f, b = BASE[i]!, out: { key: string; n: string; s: number }[] = [], add = (key: string, v: number, s: number, d = 0) => { if (s > 0) out.push({ key, n: num(v, d), s }) }
  const buy = (1 - b.fuelCap / Math.max(1e-9, f.fossil!)) * 100, eat = (1 - b.foodCap / b.foodNeed) * 100
  add('fuelBuy', Math.min(100, buy), buy > 40 ? buy / 40 : 0); add('fuelSell', b.fuelCap / Math.max(1e-9, f.fossil!), b.fuelCap > f.fossil! * 1.6 && b.fuelTax > 0.5 ? 2.6 : 0, 1)
  add('old', f.old!, f.old! > 17 ? f.old! / 12 : 0); add('young', f.young!, f.young! > 32 ? f.young! / 20 : 0); add('hunger', f.hunger!, f.hunger! > 4 ? 1 + f.hunger! / 9 : 0)
  add('debt', f.debt!, f.debt! > 75 ? f.debt! / 55 : 0); add('clean', b.energy ? f.clean! / b.energy * 100 : 0, f.clean! / b.energy > 0.4 ? 1.8 : f.clean! / b.energy < 0.08 ? 1.3 : 0)
  add('foodBuy', eat, eat > 25 ? eat / 28 : 0); add('foodSell', (1 - b.foodNeed / b.foodCap) * 100, b.foodNeed < b.foodCap * 0.85 ? 1.9 : 0); add('inflation', f.inflation!, f.inflation! > 9 ? 1.5 + f.inflation! / 40 : 0)
  add('jobs', f.unemployment!, f.unemployment! > 9 ? f.unemployment! / 7 : 0, 1); add('deficit', -b.balance, b.balance < -4 ? -b.balance / 3.4 : 0, 1); add('trade', f.exports! / f.gdp! * 100, f.exports! / f.gdp! > 0.55 ? 1.4 : 0.1)
  return out.sort((a, c) => c.s - a.s).slice(0, 5)
}

// --- Running the game ----------------------------------------------------------
export function say(k: string) { ui.toast = t(k); setTimeout(() => { ui.toast = '' }, 2600) }
const PACE = [0, 1500, 600, 170]
let timer = 0
export function setSpeed(n: number) {
  clearTimeout(timer); ui.speed = n
  if (n) { ui.last = n; loop() } else if (ui.screen === 'game') void store('auto')
}
export const toggle = () => { if (ui.screen === 'game' && !open.value) setSpeed(ui.speed ? 0 : ui.last) }
export const open = computed(() => { const p = w().player; return !!p && (p.pending.length > 0 || (!!p.result && !ui.endSeen)) })
function loop() {
  timer = window.setTimeout(() => {
    const x = world.value, ok = tick(x); touch()
    if (!ok || x.player?.pending.length || x.player?.result) { ui.speed = 0; void store('auto'); return }
    if (x.m % 6 === 0) void store('auto')
    if (ui.speed) loop()
  }, PACE[ui.speed])
}
export function begin(i: number, goal: GoalId, years: number, seed: number) {
  world.value = newGame(seed, { i, goal, years })
  ui.screen = 'game'; ui.tab = 'home'; ui.layer = 'relation'; ui.pick = -1; ui.speed = 0; ui.endSeen = false; ui.touched = false
  if (!disk.get('guided')) ui.guide = 0
  touch(); void store('auto')
}
export const guideDone = () => { ui.guide = -1; disk.set('guided', '1') }
export function decide(n: number) { const was = ui.last; if (reply(world.value, n)) { touch(); void store('auto'); void was } }
export function observe() { watchOn(world.value); ui.endSeen = true; ui.layer = 'perHead'; ui.tab = 'globe'; touch() }

export type SlotInfo = { m: number; i: number } | null
export const slots = reactive<Record<string, SlotInfo>>({ auto: null, 1: null, 2: null, 3: null })
export function readSlots() { for (const k in slots) { try { slots[k] = JSON.parse(disk.get('info.' + k) ?? 'null') } catch { slots[k] = null } } }
readSlots()
export async function store(slot: string): Promise<boolean> {
  const x = world.value, info = JSON.stringify({ m: x.m, i: x.player?.i ?? -1 })
  const ok = disk.set(slot === 'auto' ? 'auto' : 'slot.' + slot, await pack(save(x))) && disk.set('info.' + slot, info)
  if (ok) { slots[slot] = JSON.parse(info); if (slot === 'auto') ui.hasAuto = true }
  if (slot !== 'auto') say(ok ? 'saved' : 'noStore')
  return ok
}
function enter(x: World) {
  setSpeed(0); world.value = x; ui.screen = 'game'; ui.pick = -1; ui.menu = false; ui.endSeen = false; ui.guide = -1
  if (!x.player) { ui.tab = 'globe'; ui.layer = 'perHead' }
  touch(); say('loaded')
}
export async function restore(slot: string) { const s = disk.get(slot === 'auto' ? 'auto' : 'slot.' + slot); if (s) try { enter(load(await unpack(s))) } catch { say('badFile') } }
export function download() {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([save(world.value)], { type: 'application/json' }))
  a.download = `orbe-${INFO[me.value]?.iso3 ?? 'world'}-${world.value.m}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
export async function upload(f: File) { try { enter(load(await f.text())) } catch { say('badFile') } }
export function setLang(l: Lang) { ui.lang = l; disk.set('lang', l); document.documentElement.lang = l === 'pt' ? 'pt-BR' : 'en' }
if (typeof document !== 'undefined') document.documentElement.lang = ui.lang === 'pt' ? 'pt-BR' : 'en'
export const goalNow = (k: string) => goalValue(w(), me.value, k)
export const quiet = (v: number) => clamp(v, -1e9, 1e9)
export { gdp, key }
