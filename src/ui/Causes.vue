<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Cause } from '../engine/index.ts'
import { FORMAT, num, show, signed, t } from './store.ts'
/** The sum that the engine used, drawn as bars around zero. Clicking the value opens or closes it. */
const p = defineProps<{ k: string; list: Cause[]; value?: number; open?: boolean; label?: string; note?: string }>()
const shown = ref(!!p.open)
const total = computed(() => p.list.reduce((s, c) => s + c[1], 0))
const digits = computed(() => Math.abs(total.value) >= 20 && p.k !== 'balance' ? 0 : 1)
const FIRST = ['start', 'normal', 'base', 'target', 'relation']
const rows = computed(() => {
  const joined = new Map<string, number>(); for (const [k, v] of p.list) joined.set(k, (joined.get(k) ?? 0) + v)
  const min = digits.value ? 0.05 : 0.5, all = [...joined].filter(c => c[0] !== 'normal' && c[0] !== 'start' || p.k === 'hunger')
  const big = all.filter(c => Math.abs(c[1]) >= min).sort((a, b) => (FIRST.includes(b[0]) ? 1e6 : Math.abs(b[1])) - (FIRST.includes(a[0]) ? 1e6 : Math.abs(a[1])))
  const top = big.slice(0, 11), rest = all.reduce((s, c) => s + c[1], 0) - top.reduce((s, c) => s + c[1], 0)
  const out = top.map(c => ({ name: t('c.' + c[0]), v: c[1] })); if (Math.abs(rest) >= min) out.push({ name: t('others'), v: rest })
  return out
})
const most = computed(() => Math.max(...rows.value.map(r => Math.abs(r.v)), 0.1)), left = computed(() => { const n = Math.max(0, ...rows.value.map(r => -r.v)), q = Math.max(0, ...rows.value.map(r => r.v)); return n / (n + q || 1) * 100 })
const wide = (v: number) => Math.abs(v) / most.value * Math.max(left.value, 100 - left.value)
const good = computed(() => FORMAT[p.k]?.good ?? 1)
</script>
<template>
  <div class="cause" :class="{ open: shown }">
    <button type="button" class="head" :aria-expanded="shown" @click="shown = !shown"><span>{{ label ?? t('v.' + k) }}</span><b>{{ show(k, value ?? total) }}</b><i>{{ t('why') }}</i></button>
    <div v-if="shown" class="bars">
      <p v-if="note" class="note">{{ note }}</p>
      <div v-for="r in rows" :key="r.name" class="bar"><span>{{ r.name }}</span><em><u :class="r.v * (good || 1) >= 0 ? 'good' : 'bad'" :style="{ width: wide(r.v) + '%', left: (r.v >= 0 ? left : left - wide(r.v)) + '%' }" /><s :style="{ left: left + '%' }" /></em><b>{{ signed(r.v, digits) }}</b></div>
      <div class="bar sum"><span>{{ t(value !== undefined && Math.abs(value - total) > 0.4 ? 'heading' : 'sum') }}</span><em /><b>{{ num(total, digits) }}</b></div>
    </div>
  </div>
</template>
