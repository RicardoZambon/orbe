<script setup lang="ts">
import { computed, ref } from 'vue'
import { DEEDS, FIGURE_KEYS, INFO, LIMIT, LINES, BASE, act, canDo, energyUse, figure, flows, foodMade, foodNet, fuelMade, fuelNet, gdp, interestRate, mediations, met, perHead, pop, progress, relation, setBudget, tieCauses, worldNow, emissions, type Line } from '../engine/index.ts'
import Causes from './Causes.vue'
import Chart from './Chart.vue'
import Programmes from './Programmes.vue'
import { FORMAT, LAYERS, causes, key, layerValue, me, money, name, newsText, month, num, pct, people, show, signed, t, tense, touch, ui, w, type Layer } from './store.ts'

const i = computed(() => me.value), c = computed(() => w().c[i.value]!), g = computed(() => gdp(c.value)), mine = computed(() => w().mine)
const world = computed(() => worldNow(w()))
const lines = ['tax', ...LINES] as const
const now = (l: Line | 'tax') => l === 'tax' ? c.value.tax : c.value.spend[l], goal = (l: Line | 'tax') => l === 'tax' ? c.value.taxGoal : c.value.goal[l]
const low = (l: Line | 'tax') => { const b = BASE[i.value]!; return l === 'tax' ? Math.max(2, b.tax - 10) : Math.max(0, b.spend[l] - LIMIT[l]) }, high = (l: Line | 'tax') => { const b = BASE[i.value]!; return l === 'tax' ? b.tax + 14 : b.spend[l] + LIMIT[l] }
function change(l: Line | 'tax', v: number) { setBudget(c.value, i.value, l, v); ui.touched = true; touch() }
const review = computed(() => Math.max(0, 48 - (w().m - c.value.since)))
const trade = computed(() => ui.tab === 'trade' ? flows(w(), i.value) : { sells: [], buys: [] })
const other = computed(() => ui.pick >= 0 && ui.pick !== i.value ? ui.pick : -1)
const offers = computed(() => other.value < 0 ? [] : DEEDS.map(d => ({ d, k: canDo(w(), i.value, other.value, d) })).filter(o => o.k.ok || !['none', 'calm', 'noDispute', 'noNeed'].includes(o.k.why!)))
const third = computed(() => { const m = other.value < 0 ? [] : mediations(w(), i.value, other.value); return m.length ? name(m[0]!) : '' })
function deed(d: typeof DEEDS[number]) { if (act(w(), i.value, other.value, d)) touch() }
const ties = computed(() => Object.entries(w().ties).filter(([k, x]) => k.split('_').map(Number).includes(i.value) && (x.deal || x.pact || x.sanction || x.war)).map(([k, x]) => ({ j: k.split('_').map(Number).find(n => n !== i.value)!, x })))
const stats = computed(() => { const j = other.value, o = w().c[j]; return o ? [['pop', pop(o)], ['perHead', perHead(o)], ['support', o.support], ['growth', layerValue('growth', j)], ['hunger', o.hunger], ['cleanShare', o.clean / energyUse(o) * 100], ['debt', o.debt / gdp(o) * 100], ['partner', layerValue('partner', j)]] as [string, number][] : [] })
const tieOf = (j: number) => w().ties[key(i.value, j)]
const by = ref<Layer>('perHead'), more = ref(false)
const ranking = computed(() => { const s = FORMAT[by.value]?.good === -1 && by.value !== 'food' ? -1 : 1; void s; return INFO.map(x => ({ i: x.i, v: layerValue(by.value, x.i) })).filter(x => Number.isFinite(x.v)).sort((a, b) => b.v - a.v) })
const place = computed(() => ranking.value.findIndex(r => r.i === i.value))
const news = computed(() => { const x = w().news; return x.filter(n => i.value < 0 || n.who === i.value || n.who < 0 || ['war', 'peace', 'default', 'storm', 'drought', 'sanction'].includes(n.key) || n.p?.with === i.value).slice(-40).reverse() })
const MARK = { r: 'real', d: 'derived', e: 'estimate' } as const
const LABEL: Record<string, string> = { fossil: 'v.fossil', clean: 'v.clean', research: 'l.research', education: 'l.education', health: 'l.health', young: 'v.young', old: 'v.old', pop: 'v.pop', gdp: 'v.gdp', growth: 'v.growth', debt: 'v.debt', hunger: 'v.hunger', inflation: 'v.inflation', unemployment: 'v.unemployment', exports: 'v.exports', imports: 'v.imports', co2: 'v.co2' }
const UNIT: Record<string, (v: number) => string> = { gdp: money, exports: money, imports: money, pop: people, co2: v => num(v, 1) + ' Mt', clean: v => num(v, 0) + ' TWh', fossil: v => num(v, 0) + ' TWh', hunger: v => show('hunger', v) }
const mixTotal = computed(() => energyUse(c.value))
const spark = (k: string) => mine.value[k] ?? []
const phase = computed(() => w().enso > 0.7 ? 'nino' : w().enso < -0.7 ? 'nina' : 'neutral')
</script>
<template>
  <div v-if="i >= 0 && ui.tab === 'home'" class="page">
    <section class="mission"><h3>{{ t('goal.' + w().player!.goal) }}, {{ t('years', { n: w().player!.years }) }}</h3>
      <div v-for="p in w().player!.target" :key="p.key" class="aim" :class="{ met: met(p) }"><span>{{ t('v.' + p.key) }}</span><b>{{ show(p.key, p.now) }}</b><small>{{ t('target') }}: {{ show(p.key, p.to) }}{{ met(p) ? ' ✓' : '' }}</small><progress max="1" :value="progress(p)" /></div>
      <p class="note">{{ t('review', { n: review }) }}</p></section>
    <Causes k="support" :list="causes(i, 'support')" :value="c.support" @click="ui.touched = true" /><Causes k="growth" :list="causes(i, 'growth')" /><Causes k="inflation" :list="causes(i, 'inflation')" /><Causes k="influence" :list="causes(i, 'influence')" />
    <Programmes :top="3" />
    <Chart v-if="w().player!.target[0] && spark(w().player!.target[0].key).length > 2" :title="t('v.' + w().player!.target[0]!.key)" :series="[{ name: t('v.' + w().player!.target[0]!.key), data: spark(w().player!.target[0]!.key) }]" :f="v => show(w().player!.target[0]!.key, v)" :target="w().player!.target[0]!.to" />
    <Chart v-if="spark('support').length > 2" :title="t('v.support')" :series="[{ name: t('v.support'), data: spark('support') }]" :f="v => pct(v, 0)" :target="undefined" />
    <details class="figures"><summary>{{ t('starting') }}</summary><table><tbody><tr v-for="k in FIGURE_KEYS.filter(k => LABEL[k])" :key="k"><td>{{ t(LABEL[k]!) }}</td><td>{{ (UNIT[k] ?? (v => pct(v)))(figure(i, k).value) }}</td><td :class="figure(i, k).mark">{{ figure(i, k).year }}, {{ t(MARK[figure(i, k).mark]) }}</td></tr></tbody></table></details>
  </div>

  <div v-else-if="i >= 0 && ui.tab === 'budget'" class="page">
    <Causes k="balance" :list="causes(i, 'balance')" open />
    <dl class="tiles"><div><dt>{{ t('v.debt') }}</dt><dd>{{ pct(c.debt / g * 100, 0) }}</dd><small>{{ money(c.debt) }}</small></div><div><dt>{{ t('v.interest') }}</dt><dd>{{ pct(interestRate(c, i)) }}</dd></div><div><dt>{{ t('v.unemployment') }}</dt><dd>{{ pct(c.unemployment) }}</dd></div><div><dt>{{ t('v.gdp') }}</dt><dd>{{ money(g) }}</dd><small>{{ t('v.gap') }}: {{ signed(c.gap * 100) }}%</small></div></dl>
    <section class="sliders"><p class="note">{{ t('budgetHint') }}</p>
      <div v-for="l in lines" :key="l" class="slide"><label :for="'s-' + l">{{ t('l.' + l) }}</label><b>{{ pct(goal(l)) }}</b>
        <button type="button" :aria-label="t('less', { x: t('l.' + l) })" @click="change(l, goal(l) - 0.5)">−</button>
        <input :id="'s-' + l" type="range" :min="low(l)" :max="high(l)" step="0.1" :value="goal(l)" @input="change(l, +($event.target as HTMLInputElement).value)">
        <button type="button" :aria-label="t('more', { x: t('l.' + l) })" @click="change(l, goal(l) + 0.5)">+</button>
        <small v-if="Math.abs(now(l) - goal(l)) > 0.05">{{ pct(now(l)) }}, {{ t('going', { v: pct(goal(l)) }) }}</small></div></section>
    <Programmes :systems="['economy']" />
    <Chart v-if="spark('debt').length > 2" :title="t('v.debt')" :series="[{ name: t('v.debt'), data: spark('debt') }]" :f="v => pct(v, 0)" />
    <Chart v-if="spark('inflation').length > 2" :title="t('v.inflation') + ', ' + t('v.unemployment').toLowerCase()" :series="[{ name: t('v.inflation'), data: spark('inflation') }, { name: t('v.unemployment'), data: spark('unemployment') }]" :f="v => pct(v)" zero />
  </div>

  <div v-else-if="i >= 0 && ui.tab === 'energy'" class="page">
    <section><h3>{{ t('energyMix') }}</h3><div class="mix"><i class="clean" :style="{ width: c.clean / mixTotal * 100 + '%' }" /><i class="fossil" :style="{ width: 100 - c.clean / mixTotal * 100 + '%' }" /></div>
      <p class="mixkey"><span><i class="clean" />{{ t('v.cleanShare') }} {{ pct(c.clean / mixTotal * 100, 0) }}</span><span><i class="fossil" />{{ t('v.fossil') }} {{ num(c.fossil, 0) }} TWh</span></p></section>
    <Causes k="fuel" :list="causes(i, 'fuel')" :note="t('stock', { n: num(w().fuel.stock) })" />
    <dl class="tiles"><div><dt>{{ t('v.fuelNet') }}</dt><dd>{{ money(fuelNet(w(), i)) }}</dd><small>{{ num(fuelMade(w(), i), 0) }} / {{ num(c.fossil, 0) }} TWh</small></div><div><dt>{{ t('v.co2') }}</dt><dd>{{ show('co2', emissions(c, i)) }}</dd></div><div><dt>{{ t('v.cleanCost') }}</dt><dd>{{ signed((w().cleanCost - 1) * 100, 0) }}%</dd></div><div><dt>{{ t('v.temp') }}</dt><dd>{{ num(w().temp, 2) }} °C</dd><small>{{ t(phase) }}</small></div></dl>
    <Programmes :systems="['energy', 'climate']" />
    <Chart v-if="spark('cleanShare').length > 2" :title="t('v.cleanShare')" :series="[{ name: name(i), data: spark('cleanShare') }, { name: t('tab.globe'), data: w().world.cleanShare! }]" :f="v => pct(v, 0)" />
    <Chart v-if="spark('co2').length > 2" :title="t('v.co2')" :series="[{ name: t('v.co2'), data: spark('co2') }]" :f="v => show('co2', v)" zero />
  </div>

  <div v-else-if="i >= 0 && ui.tab === 'food'" class="page">
    <Causes k="food" :list="causes(i, 'food')" :note="t('stock', { n: num(w().food.stock) })" open /><Causes k="hunger" :list="causes(i, 'hunger')" :value="c.hunger" />
    <dl class="tiles"><div><dt>{{ t('v.harvest') }}</dt><dd>{{ money(foodMade(w(), i)) }}</dd><small>{{ signed((c.harvest - 1) * 100, 0) }}%</small></div><div><dt>{{ t('v.foodNet') }}</dt><dd>{{ money(foodNet(w(), i)) }}</dd></div><div><dt>{{ t('v.worldHunger') }}</dt><dd>{{ pct(world.hunger) }}</dd></div></dl>
    <Programmes :systems="['food']" />
    <Chart v-if="spark('hunger').length > 2" :title="t('v.hunger')" :series="[{ name: name(i), data: spark('hunger') }, { name: t('tab.globe'), data: w().world.hunger! }]" :f="v => pct(v)" zero />
    <Chart v-if="spark('food').length > 2" :title="t('v.food') + ' (2025 = 100)'" :series="[{ name: name(i), data: spark('food') }, { name: t('tab.globe'), data: w().world.food! }]" :f="v => num(v, 0)" />
  </div>

  <div v-else-if="i >= 0 && ui.tab === 'people'" class="page">
    <section><h3>{{ t('v.pop') }}: {{ people(pop(c)) }}</h3><div v-for="k in (['young', 'work', 'old'] as const)" :key="k" class="age"><span>{{ t('v.' + k) }}</span><em><u :style="{ width: c[k] / pop(c) * 100 + '%' }" /></em><b>{{ pct(c[k] / pop(c) * 100, 0) }}</b></div></section>
    <section><h3>{{ t('stocks') }}</h3><div v-for="k in (['health', 'education', 'infra', 'research'] as const)" :key="k" class="age"><span>{{ t('l.' + k) }}</span><em><u :style="{ width: Math.min(100, c.stock[k] * 50) + '%' }" /><s style="left:50%" /></em><b>{{ num(c.stock[k] * 100, 0) }}</b></div></section>
    <Programmes :systems="['people', 'science']" />
    <Chart v-if="spark('pop').length > 2" :title="t('v.pop')" :series="[{ name: t('v.pop'), data: spark('pop') }]" :f="people" />
    <Chart v-if="spark('stability').length > 2" :title="t('v.stability')" :series="[{ name: t('v.stability'), data: spark('stability') }]" :f="v => num(v, 0)" />
  </div>

  <div v-else-if="i >= 0 && ui.tab === 'trade'" class="page">
    <dl class="tiles"><div><dt>{{ t('v.exports') }}</dt><dd>{{ money(c.exports) }}</dd></div><div><dt>{{ t('v.imports') }}</dt><dd>{{ money(c.imports) }}</dd></div><div><dt>{{ t('v.fuelNet') }}</dt><dd>{{ money(fuelNet(w(), i)) }}</dd></div><div><dt>{{ t('v.foodNet') }}</dt><dd>{{ money(foodNet(w(), i)) }}</dd></div></dl>
    <section v-for="s in ([['topSells', trade.sells], ['topBuys', trade.buys]] as const)" :key="s[0]"><h3>{{ t(s[0]) }}</h3><button v-for="x in s[1].slice(0, 7)" :key="x.i" type="button" class="age" @click="ui.pick = x.i; ui.tab = 'world'"><span>{{ name(x.i) }}</span><em><u :style="{ width: x.v / (s[1][0]?.v || 1) * 100 + '%' }" /></em><b>{{ money(x.v) }}</b></button></section>
    <p class="note">{{ t('goodsNote') }}</p>
    <Chart v-if="spark('exports').length > 2" :title="t('tab.trade')" :series="[{ name: t('v.exports'), data: spark('exports') }, { name: t('v.imports'), data: spark('imports') }]" :f="money" />
  </div>

  <div v-else-if="i >= 0 && ui.tab === 'world'" class="page">
    <template v-if="other >= 0">
      <h2>{{ name(other) }}</h2><p v-if="INFO[other]!.blocs.length" class="note">{{ t('blocs') }}: {{ INFO[other]!.blocs.join(', ') }}</p>
      <Causes :key="other" k="relation" :list="tieCauses(w(), i, other)" :value="relation(w(), i, other)" />
      <p v-if="tieOf(other)?.tension" class="tension"><span>{{ t('c.tension') }}</span><meter min="0" max="100" low="45" high="75" optimum="0" :value="tieOf(other)!.tension" /><b>{{ num(tieOf(other)!.tension, 0) }}</b><small>{{ t('basis') }}: {{ t('b.' + (tieOf(other)!.basis ?? 'new')) }}</small></p>
      <dl class="tiles"><div v-for="[k, v] in stats" :key="k"><dt>{{ t('v.' + k) }}</dt><dd>{{ show(k, v) }}</dd></div></dl>
      <section class="programmes"><article v-for="o in offers" :key="o.d"><div class="what"><b>{{ t('a.' + o.d) }}</b><p>{{ t('ad.' + o.d, { name: name(other), other: third }) }}</p><p class="price"><span class="cap">{{ o.k.capital }} {{ t('capital').toLowerCase() }}</span><span v-if="o.k.cost">{{ money(o.k.cost) }} {{ o.d === 'aid' ? t('perYear') : '' }}</span></p>
        <Causes v-if="o.k.chance" k="relation" :list="o.k.chance" :label="t('thinks')" /></div><button type="button" class="act" :class="{ hard: o.d === 'sanction' }" :disabled="!o.k.ok" @click="deed(o.d)">{{ o.k.ok ? t('a.' + o.d) : t('w.' + o.k.why) }}</button></article></section>
      <button type="button" class="link" @click="ui.pick = -1">{{ t('back') }}</button>
    </template>
    <template v-else>
      <p class="note">{{ t('choosePair') }}</p>
      <section><h3>{{ t('yourTies') }}</h3><p v-if="!ties.length" class="note">{{ t('noTies') }}</p><button v-for="x in ties" :key="x.j" type="button" class="row" @click="ui.pick = x.j"><b>{{ name(x.j) }}</b><span>{{ [x.x.war && t('atWar'), x.x.deal && t('c.deal'), x.x.pact && t('c.pact'), x.x.sanction && t('sanctionsOn')].filter(Boolean).join(', ') }}</span><em>{{ signed(x.x.rel, 0) }}</em></button></section>
      <section><h3>{{ t('tense') }}</h3><button v-for="[[a, b], x] in tense.slice(0, 14)" :key="a + '_' + b" type="button" class="row" @click="ui.pick = a === i ? b : a"><b>{{ name(a) }}, {{ name(b) }}</b><span>{{ x.war ? t('atWar') : t('b.' + (x.basis ?? 'new')) }}</span><em>{{ num(x.tension, 0) }}</em></button></section>
      <Causes k="influence" :list="causes(i, 'influence')" />
    </template>
  </div>

  <div v-else class="page">
    <section><h3>{{ t('worldState') }}</h3><dl class="tiles"><div><dt>{{ t('v.gdp') }}</dt><dd>{{ money(world.gdp) }}</dd></div><div><dt>{{ t('v.pop') }}</dt><dd>{{ people(world.pop) }}</dd></div><div><dt>{{ t('v.temp') }}</dt><dd>{{ num(w().temp, 2) }} °C</dd><small>{{ t(phase) }}</small></div><div><dt>{{ t('v.co2') }}</dt><dd>{{ num(world.co2 / 1000) }} Gt</dd></div><div><dt>{{ t('v.hunger') }}</dt><dd>{{ pct(world.hunger) }}</dd></div><div><dt>{{ t('v.cleanShare') }}</dt><dd>{{ pct(world.share, 0) }}</dd></div></dl></section>
    <template v-if="w().m > 2"><Chart :title="t('v.fuel') + ', ' + t('v.food').toLowerCase() + ' (2025 = 100)'" :series="[{ name: t('v.fuel'), data: w().world.fuel! }, { name: t('v.food'), data: w().world.food! }]" :f="v => num(v, 0)" /><Chart :title="t('v.co2')" :series="[{ name: 'CO2', data: w().world.co2! }]" :f="v => num(v) + ' Gt'" zero /><Chart :title="t('v.temp')" :series="[{ name: t('v.temp'), data: w().world.temp! }]" :f="v => num(v, 2) + ' °C'" /></template>
    <section><h3>{{ t('ranking') }}</h3><label class="pick"><span class="hide">{{ t('layer') }}</span><select v-model="by"><option v-for="l in LAYERS.filter(l => i >= 0 || (l !== 'relation' && l !== 'partner'))" :key="l" :value="l">{{ t('v.' + l) }}</option></select></label>
      <ol class="rank"><li v-for="(r, n) in ranking.slice(0, more ? 200 : 10)" :key="r.i" :class="{ mine: r.i === i }"><button type="button" @click="ui.pick = r.i"><i>{{ n + 1 }}</i><b>{{ name(r.i) }}</b><em>{{ show(by, r.v) }}</em></button></li><li v-if="!more && place > 9" class="mine"><button type="button"><i>{{ place + 1 }}</i><b>{{ name(i) }}</b><em>{{ show(by, ranking[place]!.v) }}</em></button></li></ol><button type="button" class="link" @click="more = !more">{{ more ? '−' : '+' }} {{ t('ranking') }}</button></section>
    <section><h3>{{ t('news') }}</h3><ul class="news"><li v-for="(n, k) in news" :key="n.m + '-' + k" :class="'t' + n.tone"><time>{{ month(n.m) }}</time>{{ newsText(n) }}</li></ul></section>
  </div>
</template>
