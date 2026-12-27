<script setup lang="ts">
import { computed, ref } from 'vue'
import { month, t } from './store.ts'
type Series = { name: string; data: number[]; color?: string }
const p = defineProps<{ title: string; series: Series[]; f: (v: number) => string; zero?: boolean; target?: number; first?: number }>()
const COLORS = ['#1F6F9C', '#B57A00', '#C2307F'], W = 340, H = 118, L = 4, R = 62, TOP = 10, B = 18
const at = ref(-1), table = ref(false)
const n = computed(() => Math.max(...p.series.map(s => s.data.length)))
const range = computed(() => {
  const all = p.series.flatMap(s => s.data).concat(p.target !== undefined ? [p.target] : []).concat(p.zero ? [0] : []); let a = Math.min(...all), b = Math.max(...all)
  const pad = (b - a) * 0.08 || Math.abs(b) * 0.05 || 1; return [a - (p.zero && a >= 0 ? 0 : pad), b + pad] as const
})
const x = (k: number) => L + (n.value < 2 ? 0 : k / (n.value - 1)) * (W - L - R), y = (v: number) => TOP + (1 - (v - range.value[0]) / (range.value[1] - range.value[0])) * (H - TOP - B)
const line = (d: number[]) => { const step = Math.max(1, Math.floor(d.length / 170)); let s = ''; for (let k = 0; k < d.length; k += step) s += (s ? 'L' : 'M') + x(k).toFixed(1) + ' ' + y(d[k]!).toFixed(1); return s + 'L' + x(d.length - 1).toFixed(1) + ' ' + y(d[d.length - 1]!).toFixed(1) }
const ends = computed(() => { const e = p.series.map((s, k) => ({ k, v: s.data[s.data.length - 1]!, y: y(s.data[s.data.length - 1]!) })).sort((a, b) => a.y - b.y); for (let k = 1; k < e.length; k++) if (e[k]!.y - e[k - 1]!.y < 13) e[k]!.y = e[k - 1]!.y + 13; return e })
function hover(e: PointerEvent) { const r = (e.currentTarget as Element).getBoundingClientRect(), q = ((e.clientX - r.left) / r.width * W - L) / (W - L - R); at.value = Math.max(0, Math.min(n.value - 1, Math.round(q * (n.value - 1)))) }
const when = (k: number) => month(k + (p.first ?? 0))
const rows = computed(() => Array.from({ length: Math.ceil(n.value / 12) }, (_, k) => k * 12))
</script>
<template>
  <figure class="chart">
    <figcaption><span>{{ title }}</span><button type="button" class="link" @click="table = !table">{{ t(table ? 'chart' : 'table') }}</button></figcaption>
    <div v-if="series.length > 1" class="keys"><span v-for="(s, k) in series" :key="s.name"><i :style="{ background: s.color ?? COLORS[k] }" />{{ s.name }}</span></div>
    <div v-if="table" class="scroll"><table><thead><tr><th>{{ t('year') }}</th><th v-for="s in series" :key="s.name">{{ s.name }}</th></tr></thead><tbody><tr v-for="k in rows" :key="k"><td>{{ when(k) }}</td><td v-for="s in series" :key="s.name">{{ s.data[k] === undefined ? '' : f(s.data[k]!) }}</td></tr></tbody></table></div>
    <svg v-else :viewBox="`0 0 ${W} ${H}`" role="img" :aria-label="title + ': ' + series.map(s => s.name + ' ' + f(s.data[s.data.length - 1]!)).join(', ')" @pointermove="hover" @pointerdown="hover" @pointerleave="at = -1">
      <line :x1="L" :x2="W - R" :y1="H - B" :y2="H - B" class="axis" /><line v-if="range[0] < 0 && range[1] > 0" :x1="L" :x2="W - R" :y1="y(0)" :y2="y(0)" class="axis" />
      <template v-if="target !== undefined"><line :x1="L" :x2="W - R" :y1="y(target)" :y2="y(target)" class="goal" /><text :x="L + 2" :y="y(target) - 3" class="lab">{{ t('target') }} {{ f(target) }}</text></template>
      <path v-for="(s, k) in series" :key="s.name" :d="line(s.data)" fill="none" :stroke="s.color ?? COLORS[k]" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" />
      <template v-if="at < 0"><template v-for="e in ends" :key="e.k"><circle :cx="x(series[e.k]!.data.length - 1)" :cy="y(e.v)" r="3.5" :fill="series[e.k]!.color ?? COLORS[e.k]" class="dotmark" /><text :x="W - R + 7" :y="e.y + 4" class="val">{{ f(e.v) }}</text></template></template>
      <template v-else><line :x1="x(at)" :x2="x(at)" :y1="TOP - 4" :y2="H - B" class="cross" /><template v-for="(s, k) in series" :key="s.name"><circle v-if="s.data[at] !== undefined" :cx="x(at)" :cy="y(s.data[at]!)" r="4" :fill="s.color ?? COLORS[k]" class="dotmark" /><text v-if="s.data[at] !== undefined" :x="W - R + 7" :y="TOP + 12 + k * 14" class="val">{{ f(s.data[at]!) }}</text></template></template>
      <text :x="L" :y="H - 4" class="lab">{{ when(0) }}</text><text :x="at < 0 ? W - R : Math.max(L + 80, Math.min(W - R, x(at) + 24))" :y="H - 4" class="lab" text-anchor="end">{{ when(at < 0 ? n - 1 : at) }}</text>
    </svg>
  </figure>
</template>
