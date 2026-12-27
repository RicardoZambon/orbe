<script setup lang="ts">
import { geoEqualEarth, geoGraticule10, geoPath } from 'd3-geo'
import { feature, mesh } from 'topojson-client'
import atlas from 'world-atlas/countries-50m.json'
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import ids from '../../data/map-ids.json'
import { INDEX, INFO } from '../engine/index.ts'
import { color, legend, scaleOf } from './scale.ts'
import { LAYERS, layerValue, me, month, name, show, t, tense, ui, w, type Layer } from './store.ts'

const W = 1000, H = 487
const projection = geoEqualEarth().fitExtent([[4, 4], [W - 4, H - 4]], { type: 'Sphere' })
const path = geoPath(projection).digits(2)
const topo = atlas as any
type Shape = { i: number; d: string; small: boolean; x: number; y: number }
const shapes: Shape[] = [], blank: { d: string; name: string }[] = []
for (const f of (feature(topo, topo.objects.countries) as any).features) {
  const iso = f.properties.name === 'Kosovo' ? 'XKX' : (ids as Record<string, string>)[f.id ?? ''], i = iso ? INDEX[iso] : undefined
  const d = path(f) ?? ''
  if (f.id === '036' && f.properties.name !== 'Australia') continue
  if (i === undefined) blank.push({ d, name: f.properties.name })
  else { const p = projection([INFO[i]!.lon, INFO[i]!.lat])!; shapes.push({ i, d, small: path.area(f) < 5, x: p[0], y: p[1] }) }
}
for (const c of INFO) if (!shapes.some(s => s.i === c.i)) { const p = projection([c.lon, c.lat])!; shapes.push({ i: c.i, d: '', small: true, x: p[0], y: p[1] }) }
const sphere = path({ type: 'Sphere' })!, lines = path(geoGraticule10())!, borders = path(mesh(topo, topo.objects.countries, (a, b) => a !== b))!
const seas = [[-32, 32, 'Atlântico', 'Atlantic'], [-140, 8, 'Pacífico', 'Pacific'], [78, -22, 'Índico', 'Indian Ocean'], [-20, -48, 'Oceano Austral', 'Southern Ocean']].map(s => ({ p: projection([s[0] as number, s[1] as number])!, n: [s[2], s[3]] as string[] }))
const at = new Map(shapes.map(s => [s.i, s]))

// --- Moving the map ---
const box = ref<HTMLElement>(), size = reactive({ w: 800, h: 500 }), v = reactive({ k: 1, x: 0, y: 0 })
const fit = computed(() => Math.min(size.w / W, size.h / H))
/** On tall screens the map starts closer, so countries stay large enough to tap. */
const least = computed(() => size.w < 700 ? Math.min(1.7, Math.max(1, size.h / H / fit.value * 0.86)) : 1)
function settle() {
  v.k = Math.min(14, Math.max(1, v.k))
  const s = fit.value * v.k, mw = W * s, mh = H * s
  v.x = mw <= size.w ? (size.w - mw) / 2 : Math.min(0, Math.max(size.w - mw, v.x)); v.y = mh <= size.h ? (size.h - mh) / 2 : Math.min(0, Math.max(size.h - mh, v.y))
}
function zoom(by: number, cx = size.w / 2, cy = size.h / 2) {
  const k = Math.min(14, Math.max(1, v.k * by)), r = k / v.k
  v.x = cx - (cx - v.x) * r; v.y = cy - (cy - v.y) * r; v.k = k; settle()
}
function center(i: number, k: number) { const s = at.get(i)!; v.k = k; const z = fit.value * k; v.x = size.w / 2 - s.x * z; v.y = size.h / 2 - s.y * z; settle() }
const touches = new Map<number, { x: number; y: number }>()
let moved = 0, spread = 0
const local = (e: PointerEvent | WheelEvent) => { const r = box.value!.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top } }
function down(e: PointerEvent) { touches.set(e.pointerId, local(e)); if (touches.size === 1) moved = 0; spread = 0 }
function move(e: PointerEvent) {
  const p = local(e), was = touches.get(e.pointerId)
  hover(e)
  if (!was) return
  if (touches.size === 1) { v.x += p.x - was.x; v.y += p.y - was.y; moved += Math.abs(p.x - was.x) + Math.abs(p.y - was.y); settle(); if (moved > 6 && !box.value!.hasPointerCapture(e.pointerId)) box.value!.setPointerCapture(e.pointerId) }
  touches.set(e.pointerId, p)
  if (touches.size === 2) { const [a, b] = [...touches.values()] as [{ x: number; y: number }, { x: number; y: number }], d = Math.hypot(a.x - b.x, a.y - b.y); if (spread) zoom(d / spread, (a.x + b.x) / 2, (a.y + b.y) / 2); spread = d; moved = 99 }
}
function up(e: PointerEvent) { touches.delete(e.pointerId); spread = 0 }
function choose(i: number) { if (moved > 6) return; ui.pick = i; if (ui.screen === 'game' && i !== me.value) ui.tab = 'world'; else if (ui.screen === 'game') ui.tab = 'home' }

// --- What is under the pointer ---
const tip = reactive({ i: -1, x: 0, y: 0, blank: '' })
function hover(e: PointerEvent) {
  if (e.pointerType === 'touch') return
  const el = (e.target as Element).closest('[data-i],[data-n]') as HTMLElement | null, p = local(e)
  tip.i = el?.dataset.i ? +el.dataset.i : -1; tip.blank = el?.dataset.n ?? ''; tip.x = p.x; tip.y = p.y
}
const layers = computed<Layer[]>(() => LAYERS.filter(l => me.value >= 0 || (l !== 'relation' && l !== 'partner')))
const layer = computed<Layer>(() => layers.value.includes(ui.layer) ? ui.layer : 'perHead')
const fills = computed(() => { const l = layer.value, s = scaleOf(l); return new Map(shapes.map(x => [x.i, x.i === me.value ? '' : color(s, layerValue(l, x.i))])) })
const keys = computed(() => legend(layer.value))
const wars = computed(() => tense.value.filter(x => x[1].war).map(([[a, b]]) => [at.get(a)!, at.get(b)!] as const))
const focus = computed(() => ui.screen === 'start' ? ui.pick : me.value)

// --- The frame of the chart is the calendar ---
const M = 11
const frame = computed(() => {
  const x = w(), months = x.player ? x.player.years * 12 : 360, a = size.w - M, b = size.h - M, round = 2 * (a + b)
  const years = months / 12, part = (n: number, d: number) => { const s = round * n / d; let q = s; if (q <= a) return [q + M / 2, M / 2]; q -= a; if (q <= b) return [a + M / 2, q + M / 2]; q -= b; if (q <= a) return [a + M / 2 - q, b + M / 2]; q -= a; return [M / 2, b + M / 2 - q] }
  return { a, b, round, year: round / years, done: Math.min(1, x.m / months) * round, now: part(Math.min(x.m, months), months), marks: Array.from({ length: Math.floor(years / 5) - 1 }, (_, n) => ({ n: 2026 + (n + 1) * 5, p: part((n + 1) * 5, years) as [number, number] })) }
})
let watch: ResizeObserver
onMounted(() => {
  const measure = () => { const r = box.value!.getBoundingClientRect(), first = size.w === 800; size.w = Math.max(200, r.width); size.h = Math.max(150, r.height); if (first) { v.k = least.value; const s = fit.value * v.k; v.x = (size.w - W * s) * 0.36; v.y = (size.h - H * s) / 2 } settle() }
  watch = new ResizeObserver(measure); watch.observe(box.value!); measure()
  if (me.value >= 0 && size.w < 700) center(me.value, 2.4)
})
onBeforeUnmount(() => watch.disconnect())
defineExpose({ center })
</script>

<template>
  <div ref="box" class="map" @pointerdown="down" @pointermove="move" @pointerup="up" @pointercancel="up" @pointerleave="tip.i = -1; tip.blank = ''" @wheel.prevent="e => { const p = local(e); zoom(Math.exp(-e.deltaY * 0.0014), p.x, p.y) }">
    <svg :width="size.w" :height="size.h" role="group" :aria-label="t('layer') + ': ' + t('v.' + layer)">
      <defs><pattern id="hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="5" fill="#E4ECEE" /><path d="M0 0V5" stroke="#9FB3BA" stroke-width="1.4" /></pattern></defs>
      <g :transform="`translate(${v.x} ${v.y}) scale(${fit * v.k})`">
        <path :d="sphere" class="sea" /><path :d="lines" class="grid" />
        <text v-for="s in seas" :key="s.n[1]" :x="s.p[0]" :y="s.p[1]" class="ocean">{{ s.n[ui.lang === 'pt' ? 0 : 1] }}</text>
        <path v-for="b in blank" :key="b.name" :d="b.d" class="blank" :data-n="b.name" />
        <path v-for="s in shapes" :key="s.i" v-show="s.d" :d="s.d" :data-i="s.i" class="land" :class="{ mine: s.i === me }" :style="{ fill: fills.get(s.i) || undefined }" @click="choose(s.i)" />
        <path :d="borders" class="border" />
        <template v-for="s in shapes" :key="'c' + s.i"><circle v-if="s.small" :cx="s.x" :cy="s.y" :r="4.2 / (fit * v.k)" :data-i="s.i" class="land dot" :class="{ mine: s.i === me }" :style="{ fill: fills.get(s.i) || undefined }" @click="choose(s.i)" /></template>
        <path v-if="focus >= 0 && at.get(focus)?.d" :d="at.get(focus)!.d" class="ring me" />
        <path v-if="ui.pick >= 0 && ui.pick !== focus && at.get(ui.pick)?.d" :d="at.get(ui.pick)!.d" class="ring" />
        <g v-for="([a, b], n) in wars" :key="n"><line :x1="a.x" :y1="a.y" :x2="b.x" :y2="b.y" class="war" /></g>
        <circle v-if="focus >= 0" :cx="at.get(focus)!.x" :cy="at.get(focus)!.y" :r="7 / (fit * v.k)" class="capital" />
      </g>
      <g class="frame">
        <rect :x="M / 2" :y="M / 2" :width="frame.a" :height="frame.b" class="f0" /><rect :x="M / 2" :y="M / 2" :width="frame.a" :height="frame.b" class="f1" :stroke-dasharray="`${frame.year} ${frame.year}`" />
        <rect :x="M / 2" :y="M / 2" :width="frame.a" :height="frame.b" class="f2" :stroke-dasharray="`${frame.done} ${frame.round}`" />
        <circle :cx="Math.max(8, Math.min(size.w - 8, frame.now[0]))" :cy="Math.max(8, Math.min(size.h - 8, frame.now[1]))" r="6.5" class="f3" />
      </g>
    </svg>
    <span v-for="m in frame.marks" :key="m.n" class="mark" :style="{ left: Math.min(size.w - 48, Math.max(14, m.p[0] - 15)) + 'px', top: Math.min(size.h - 32, Math.max(14, m.p[1] - 8)) + 'px' }">{{ m.n }}</span>
    <div class="legend">
      <label class="pick"><span class="hide">{{ t('layer') }}</span><select :value="layer" @change="ui.layer = ($event.target as HTMLSelectElement).value as Layer"><option v-for="l in layers" :key="l" :value="l">{{ t('v.' + l) }}</option></select></label>
      <ul><li v-for="k in keys" :key="k.text"><i :style="{ background: k.color }" />{{ k.text }}</li><li><i class="hatch" />{{ t('noData') }}</li></ul>
    </div>
    <div class="zoom"><button type="button" :aria-label="t('zoomIn')" @click="zoom(1.6)">+</button><button type="button" :aria-label="t('zoomOut')" @click="zoom(1 / 1.6)">−</button></div>
    <div v-if="tip.i >= 0 || tip.blank" class="tip" :style="{ left: Math.min(size.w - 190, tip.x + 14) + 'px', top: Math.min(size.h - 70, tip.y + 14) + 'px' }">
      <b>{{ tip.i >= 0 ? name(tip.i) : tip.blank }}</b><span v-if="tip.i >= 0 && Number.isFinite(layerValue(layer, tip.i))">{{ t('v.' + layer) }}: {{ show(layer, layerValue(layer, tip.i)) }}</span><span v-else>{{ tip.i === me && tip.i >= 0 ? t('youAre') : t('noData') }}</span>
    </div>
    <span class="hide">{{ month(w().m) }}</span>
  </div>
</template>
