<script setup lang="ts">
import { computed } from 'vue'
import { PROGRAMME, PROGRAMMES, advice, canStart, programmeCost, start } from '../engine/index.ts'
import { me, money, num, t, touch, ui, w } from './store.ts'
const p = defineProps<{ systems?: string[]; top?: number }>()
const list = computed(() => {
  const x = w(), c = x.c[me.value]!
  const ids = p.top ? advice(x, me.value).slice(0, p.top).map(a => a.id) : PROGRAMMES.filter(q => p.systems!.includes(q.system)).map(q => q.id)
  return ids.map(id => ({ id, q: PROGRAMME[id]!, k: canStart(x, me.value, id), on: c.building.find(b => b.id === id), level: c.level[id] ?? 0, share: programmeCost(c, id) }))
})
function go(id: string) { if (start(w(), me.value, id)) { ui.touched = true; touch() } }
</script>
<template>
  <section class="programmes">
    <h3>{{ t(top ? 'advice' : 'programmes') }}</h3><p v-if="top" class="note">{{ t('adviceHint') }}</p>
    <article v-for="x in list" :key="x.id" :class="{ on: x.on }">
      <div class="what"><b>{{ t('p.' + x.id) }}</b><small v-if="x.level || x.on">{{ t('level', { a: x.level, b: x.q.max }) }}</small><p>{{ t('d.' + x.id) }}</p>
        <p class="price"><span>{{ money(x.k.cost) }} <small>({{ num(x.share, x.share < 0.1 ? 2 : 1) }}%)</small></span><span class="cap">{{ x.k.capital }} {{ t('capital').toLowerCase() }}</span><span>{{ t('months', { n: x.q.months }) }}</span></p></div>
      <div v-if="x.on" class="wait"><progress :max="x.q.months" :value="x.q.months - x.on.left" /><small>{{ t('left', { n: x.on.left }) }}</small></div>
      <button v-else type="button" class="act" :disabled="!x.k.ok" @click="go(x.id)">{{ x.k.ok ? t('startIt') : t('w.' + x.k.why) }}</button>
    </article>
  </section>
</template>
