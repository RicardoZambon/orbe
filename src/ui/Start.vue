<script setup lang="ts">
import { computed, ref } from 'vue'
import { GOALS, INFO, TERMS, figure, targets, type GoalId } from '../engine/index.ts'
import { FORMAT, begin, briefing, name, num, restore, setLang, show, t, ui, w } from './store.ts'
const find = ref(''), goal = ref<GoalId>('prosperity'), years = ref(20)
const clean = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const all = computed(() => INFO.map(c => ({ i: c.i, name: name(c.i) })).sort((a, b) => a.name.localeCompare(b.name)))
const hits = computed(() => { const q = clean(find.value.trim()); return q ? all.value.filter(c => clean(c.name).includes(q)).slice(0, 8) : [] })
const SHOW = ['BRA', 'JPN', 'NGA', 'IND', 'DEU', 'EGY'].map(x => INFO.findIndex(c => c.iso3 === x))
const parts = computed(() => ui.pick < 0 ? [] : targets(w(), ui.pick, goal.value, years.value))
const key = [['pop', 'pop'], ['perHead', 'gdp'], ['hunger', 'hunger'], ['debt', 'debt']] as const
const fig = (k: string, i: number) => { const f = INFO[i]!.f; return k === 'perHead' ? f.gdp! / f.pop! * 1000 : f[k]! }
const mark = (k: string, i: number) => figure(i, k)
function pick(i: number) { ui.pick = i; find.value = '' }
</script>
<template>
  <div class="startpage">
    <header><h1>Orbe</h1><button type="button" class="link" @click="setLang(ui.lang === 'pt' ? 'en' : 'pt')">{{ t('language') }}</button></header>
    <template v-if="ui.pick < 0">
      <p class="lead">{{ t('tagline') }}</p>
      <button v-if="ui.hasAuto" type="button" class="act wide" @click="restore('auto')">{{ t('resume') }}</button>
      <label class="search"><span>{{ t('search') }}</span><input v-model="find" type="search" autocomplete="off" @keydown.enter="hits[0] && pick(hits[0].i)"></label>
      <ul v-if="hits.length" class="hits"><li v-for="c in hits" :key="c.i"><button type="button" @click="pick(c.i)">{{ c.name }}</button></li></ul>
      <template v-else><p class="note">{{ t('pickHint') }}</p><div class="chips"><button v-for="i in SHOW" :key="i" type="button" @click="pick(i)">{{ name(i) }}</button></div></template>
      <div class="fine"><p><b>{{ t('model') }}</b></p><p>{{ t('borders') }}</p><p>{{ t('leader') }}</p><p>{{ t('sources') }}</p></div>
    </template>
    <template v-else>
      <button type="button" class="link" @click="ui.pick = -1">{{ t('back') }}</button>
      <h2>{{ name(ui.pick) }}</h2>
      <dl class="tiles"><div v-for="[k, src] in key" :key="k"><dt>{{ t('v.' + k) }}</dt><dd>{{ show(k, fig(k, ui.pick)) }}</dd><small :class="mark(src, ui.pick).mark">{{ mark(src, ui.pick).mark === 'e' ? t('estimate') : mark(src, ui.pick).year }}</small></div></dl>
      <ul class="brief"><li v-for="b in briefing(ui.pick)" :key="b.key">{{ t('brief.' + b.key, { n: b.n }) }}</li></ul>
      <fieldset class="goals"><legend>{{ t('goalTitle') }}</legend>
        <label v-for="g in GOALS" :key="g" :class="{ on: goal === g }"><input v-model="goal" type="radio" name="goal" :value="g"><b>{{ t('goal.' + g) }}</b><span>{{ t('goalText.' + g) }}</span></label></fieldset>
      <fieldset class="terms"><legend>{{ t('termTitle') }}</legend><label v-for="y in TERMS" :key="y" :class="{ on: years === y }"><input v-model="years" type="radio" name="years" :value="y">{{ t('years', { n: y }) }}</label></fieldset>
      <ul class="aims"><li v-for="g in parts" :key="g.key"><span>{{ t('v.' + g.key) }}</span><b>{{ show(g.key, g.from) }}</b><i>→</i><b class="to">{{ FORMAT[g.key] ? show(g.key, g.to) : num(g.to) }}</b></li></ul>
      <button type="button" class="act wide" @click="begin(ui.pick, goal, years, Math.floor(Math.random() * 1e9))">{{ t('begin', { name: name(ui.pick) }) }}</button>
    </template>
  </div>
</template>
