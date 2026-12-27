<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { EVENTS, gdp, met, progress, sumOf } from '../engine/index.ts'
import Causes from './Causes.vue'
import MapView from './Map.vue'
import Panel from './Panel.vue'
import Start from './Start.vue'
import { TABS, causes, decide, download, eventText, guideDone, live, me, money, month, name, newsText, num, observe, open, restore, setLang, setSpeed, show, signed, slots, store, t, toggle, ui, upload, w } from './store.ts'

const c = live(() => w().c[me.value]), ask = computed(() => w().player?.pending[0]), result = computed(() => w().player?.result && !ui.endSeen ? w().player! : null)
const dialog = ref<HTMLElement>(), file = ref<HTMLInputElement>(), panel = ref<HTMLElement>(), map = ref<InstanceType<typeof MapView>>()
const latest = computed(() => { const x = w().news.map((n, id) => ({ ...n, id: n.m + n.key + n.who + JSON.stringify(n.p ?? 0) })).filter(n => n.who === me.value || ['war', 'peace', 'droughtZone', 'default'].includes(n.key) || n.p?.with === me.value).slice(-3).reverse(); return ui.screen === 'game' ? x.filter(n => w().m - n.m < 9) : [] })
const gain = computed(() => c.value ? 0.75 + (c.value.support - 45) * 0.028 : 0)
const GUIDE = 7
/** Steps 2 to 5 go on when the player does what they ask. */
watch(() => [ui.tab, ui.speed, ui.pick, c.value?.building.length, c.value?.taxGoal, JSON.stringify(c.value?.goal)], (a, b) => {
  if (ui.guide === 2 && (a[4] !== b[4] || a[5] !== b[5])) ui.guide = 3
  else if (ui.guide === 3 && a[3] !== b[3] && a[3]) ui.guide = 4
  else if (ui.guide === 4 && ui.speed) ui.guide = 5
  else if (ui.guide === 5 && ui.pick >= 0 && ui.pick !== me.value) ui.guide = 6
})
watch(() => ui.tab, () => { if (panel.value) panel.value.scrollTop = 0 }); watch(() => ui.pick, () => { if (panel.value) panel.value.scrollTop = 0 })
watch([ask, result, () => ui.menu], async () => { await nextTick(); (dialog.value?.querySelector('button:not(:disabled)') as HTMLElement | null)?.focus() })
function keys(e: KeyboardEvent) {
  const el = e.target as HTMLElement
  if (['INPUT', 'SELECT', 'TEXTAREA'].includes(el.tagName) && (el as HTMLInputElement).type !== 'range') return
  if (e.key === ' ' && ui.screen === 'game' && !open.value && !ui.menu) { e.preventDefault(); el.blur?.(); toggle() }
  else if (e.key === 'Escape') { if (ui.menu) ui.menu = false; else ui.pick = -1 }
  else if (['1', '2', '3'].includes(e.key) && ui.screen === 'game' && !open.value && !ui.menu) setSpeed(+e.key)
}
const hide = () => { if (document.hidden && ui.speed) setSpeed(0) }
onMounted(() => { addEventListener('keydown', keys); document.addEventListener('visibilitychange', hide) })
onBeforeUnmount(() => { removeEventListener('keydown', keys); document.removeEventListener('visibilitychange', hide) })
function fresh() { setSpeed(0); ui.menu = false; ui.screen = 'start'; ui.pick = -1; ui.guide = -1 }
const cost = (n: number) => { const o = EVENTS[ask.value!.id]!.options[n]!, v = o.cost / 100 * gdp(c.value!); return [v > 0 ? money(v) : v < 0 ? t('gain', { v: money(-v) }) : '', o.capital ? o.capital + ' ' + t('capital').toLowerCase() : ''].filter(Boolean).join(' + ') || t('free') }
const effect = (o: string) => t(o === 'wait' ? 'od.wait.' + ask.value!.id : 'od.' + o)
const bar = computed(() => [['support', c.value!.support], ['growth', sumOf(causes(me.value, 'growth'))], ['balance', sumOf(causes(me.value, 'balance'))], ['food', sumOf(causes(me.value, 'food'))]] as [string, number][])
const TO: Record<string, typeof TABS[number]> = { support: 'home', growth: 'home', balance: 'budget', food: 'food' }
const ICON: Record<string, string> = { home: 'M4 11 12 4l8 7M6 10v9h12v-9', budget: 'M5 19V9M10 19V5M15 19v-7M20 19V8', energy: 'M13 3 6 13h5l-1 8 7-11h-5z', food: 'M12 21V9M12 13c-4 0-6-2-6-6 4 0 6 2 6 6ZM12 11c0-4 2-6 6-6 0 4-2 6-6 6Z', people: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM3 20c0-4 2.500-6 6-6s6 2 6 6M16 11a2.500 2.500 0 1 0 0-5M17 14c2.500.500 4 2.500 4 6', trade: 'M4 8h13l-3-3M20 16H7l3 3', world: 'M4 6h10v7H8l-4 3zM17 10h3v9l-3-2h-6v-2', globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18' }
</script>
<template>
  <div class="app" :class="[ui.screen, { asked: open }]">
    <header v-if="ui.screen === 'game'" class="top">
      <button v-if="me >= 0" type="button" class="who" @click="ui.pick = -1; ui.tab = 'home'; map?.center(me, 3)">{{ name(me) }}</button><b v-else class="who">{{ t('watching') }}</b>
      <div class="time"><time>{{ month(w().m) }}</time><button type="button" class="play" :class="{ run: ui.speed }" :aria-label="t(ui.speed ? 'pause' : 'play')" @click="toggle"><svg viewBox="0 0 24 24"><path :d="ui.speed ? 'M8 5v14M16 5v14' : 'M8 5l11 7-11 7z'" /></svg></button><button v-for="n in 3" :key="n" type="button" class="pace" :class="{ on: (ui.speed || ui.last) === n }" :aria-label="t('speed', { n })" :aria-pressed="ui.speed === n" @click="setSpeed(n)">{{ '›'.repeat(n) }}</button></div>
      <nav v-if="me >= 0" class="vital"><button v-for="[k, v] in bar" :key="k" type="button" :class="{ warn: k === 'support' && v < 35 }" @click="ui.tab = TO[k]!; ui.pick = -1"><span class="long">{{ t('v.' + k) }}</span><span class="short">{{ t('s.' + k) }}</span><b>{{ show(k, v) }}</b></button><button type="button" class="capital" @click="ui.tab = 'home'"><span class="long">{{ t('capital') }}</span><span class="short">{{ t('s.capital') }}</span><b>{{ num(c!.capital, 0) }} <small>{{ signed(gain) }}</small></b></button></nav>
      <button type="button" class="menu" @click="ui.menu = true; setSpeed(0)">{{ t('menu') }}</button>
    </header>
    <main class="stage"><MapView ref="map" />
      <ul v-if="latest.length" class="ticker" aria-live="off"><li v-for="n in latest" :key="n.id" :class="'t' + n.tone"><time>{{ month(n.m) }}</time>{{ newsText(n) }}</li></ul>
      <aside v-if="ui.guide >= 0 && ui.screen === 'game' && !open" class="guide"><header><b>{{ t('g.title') }}</b><small>{{ t('g.step', { a: ui.guide + 1, b: GUIDE }) }}</small></header><p>{{ t('g.' + ui.guide) }}</p><footer><button type="button" class="link" @click="guideDone">{{ t('g.skip') }}</button><button type="button" class="act" @click="ui.guide + 1 < GUIDE ? ui.guide++ : guideDone()">{{ t('g.next') }}</button></footer></aside>
    </main>
    <aside class="side"><nav v-if="ui.screen === 'game'" class="tabs"><button v-for="x in TABS.filter(x => me >= 0 || x === 'globe')" :key="x" type="button" :class="{ on: ui.tab === x }" :aria-current="ui.tab === x" @click="ui.tab = x; if (x !== 'world') ui.pick = -1"><svg viewBox="0 0 24 24"><path :d="ICON[x]" /></svg>{{ t('tab.' + x) }}</button></nav>
      <div ref="panel" class="body"><Start v-if="ui.screen === 'start'" /><Panel v-else /></div></aside>

    <div v-if="ask && !ui.menu" ref="dialog" class="veil"><section class="sheet" role="dialog" aria-modal="true" :aria-label="t('e.' + ask.id)"><p class="date">{{ month(w().m) }}</p><h2>{{ t('e.' + ask.id) }}</h2><p>{{ eventText(ask.id, ask.p) }}</p>
      <button v-for="(o, n) in EVENTS[ask.id]!.options" :key="o.id" type="button" class="choice" :disabled="c!.capital < o.capital" @click="decide(n)"><b>{{ t('o.' + o.id) }}</b><span>{{ effect(o.id) }}</span><em>{{ cost(n) }}</em></button></section></div>

    <div v-else-if="result && !ui.menu" ref="dialog" class="veil"><section class="sheet" role="dialog" aria-modal="true" :aria-label="t('r.' + result.result)"><h2>{{ t('r.' + result.result) }}</h2><p>{{ result.result === 'fallen' ? t('rt.fallen', { date: month(result.endM) }) : t('rt.end', { n: result.years }) }}</p>
      <div v-for="p in result.target" :key="p.key" class="aim" :class="{ met: met(p) }"><span>{{ t('v.' + p.key) }}</span><b>{{ show(p.key, p.from) }} → {{ show(p.key, p.now) }}</b><small>{{ t('target') }}: {{ show(p.key, p.to) }}{{ met(p) ? ' ✓' : '' }}</small><progress max="1" :value="progress(p)" /></div>
      <Causes k="support" :list="causes(me, 'support')" :value="c!.support" :open="result.result === 'fallen'" /><footer><button type="button" class="act" @click="fresh">{{ t('newGame') }}</button><button type="button" class="link" @click="observe">{{ t('watch') }}</button></footer></section></div>

    <div v-if="ui.menu" ref="dialog" class="veil" @click.self="ui.menu = false"><section class="sheet" role="dialog" aria-modal="true" :aria-label="t('menu')"><h2>{{ t('menu') }}</h2>
      <div v-for="(s, k) in slots" :key="k" class="slot"><b>{{ k === 'auto' ? t('auto') : t('slot', { n: k }) }}</b><span>{{ s ? (s.i >= 0 ? name(s.i) : t('watching')) + ', ' + month(s.m) : t('empty') }}</span><button v-if="k !== 'auto'" type="button" class="act" @click="store(String(k))">{{ t('save') }}</button><button type="button" class="act soft" :disabled="!s" @click="restore(String(k))">{{ t('load') }}</button></div>
      <div class="extra"><button type="button" class="link" @click="download">{{ t('export') }}</button><button type="button" class="link" @click="file!.click()">{{ t('import') }}</button><button type="button" class="link" @click="setLang(ui.lang === 'pt' ? 'en' : 'pt')">{{ t('language') }}</button><button v-if="me >= 0" type="button" class="link" @click="ui.guide = 0; ui.menu = false">{{ t('guideAgain') }}</button><button type="button" class="link" @click="fresh">{{ t('newGame') }}</button></div>
      <input ref="file" type="file" accept=".json,application/json" hidden @change="e => { const f = (e.target as HTMLInputElement).files?.[0]; if (f) upload(f); (e.target as HTMLInputElement).value = '' }">
      <div class="fine"><p><b>{{ t('model') }}</b></p><p>{{ t('borders') }}</p><p>{{ t('leader') }}</p><p>{{ t('sources') }}</p></div><footer><button type="button" class="act" @click="ui.menu = false">{{ t('close') }}</button></footer></section></div>
    <p v-if="ui.toast" class="toast" role="status">{{ ui.toast }}</p>
  </div>
</template>
