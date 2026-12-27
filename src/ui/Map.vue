<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { allCells } from '../game/model.ts'
import type { Place } from '../game/places.ts'
import { latOf, lonOf } from '../world/geo.ts'
import { Globe } from './globe.ts'
import { drawKit } from './iso.ts'
import { t, ui, type Session } from './session.ts'
const p = defineProps<{ s: Session; early: HTMLImageElement; lon: number }>()
const giftArt = (el: unknown) => { const k = ui.gift; if (el instanceof HTMLCanvasElement && k && el.dataset.k !== k.id) { el.dataset.k = k.id; drawKit(el, allCells(k), k.size) } }
const canvas = ref<HTMLCanvasElement>(), names = ref<HTMLElement>(), q = ref(''), at = ref(0), spot = reactive({ on: false, lat: 0, lon: 0, name: '', x: 0, y: 0 }), me = reactive({ x: 0, y: 0, on: false })
let globe: Globe
const name = (v: Place) => v[ui.set.lang === 'pt' ? 1 : 2], found = computed(() => p.s.places.search(q.value))
const ideas: [string, string, number, number, number][] = [['Rio de Janeiro', 'Rio de Janeiro', -22.98, -43.15, 0.2], ['Andes, perto de Cusco', 'Andes, near Cusco', -13.35, -72.3, 0.7], ['Amazônia, perto de Manaus', 'Amazon, near Manaus', -3.15, -60.1, 0], ['Monte Fuji, Japão', 'Mount Fuji, Japan', 35.15, 138.75, 0], ['Saara, Argélia', 'Sahara, Algeria', 23.6, 5.4, 0.4], ['Himalaia, Nepal', 'Himalaya, Nepal', 27.4, 86.6, 0], ['Fiordes da Noruega', 'Norwegian fjords', 61.1, 5.6, -1], ['Ilhas gregas', 'Greek islands', 37.05, 25.2, 0.5]]
const place = (lat: number, lon: number, n = '') => { Object.assign(spot, { on: true, lat, lon, name: n || nearName(lat, lon) }) }
const nearName = (lat: number, lon: number) => { let best = 1e9, out = ''; for (const v of p.s.places.list) if (v[0] === 'c' || v[0] === 's') { const d = Math.hypot(v[3] - lat, (((v[4] - lon + 540) % 360) - 180) * Math.cos(lat * Math.PI / 180)) * (v[0] === 's' ? 2.2 : 1); if (d < best) { best = d; out = name(v) } } return out }
const choose = (v: Place) => { place(v[3], v[4], name(v)); globe.goTo(v[3], v[4], v[0] === 'c' ? 1.7 : 2.2); q.value = '' }
const go = () => p.s.land(spot.lat, spot.lon), idea = (v: typeof ideas[number]) => p.s.land(v[2], v[3], { yaw: v[4], up: 34 })
const enter = () => { const v = found.value[at.value]; if (v) choose(v); else if (spot.on) go() }
watch(q, () => { at.value = 0 })
onMounted(() => {
  globe = new Globe(canvas.value!, p.s.picture.value ?? p.early, () => innerWidth > innerHeight ? [0.17, 0] : [0, 0.17]); watch(p.s.picture, v => { if (v) globe.paint(v) }); if (!ui.started) globe.lonAt(p.lon); if (ui.started) { globe.lat = latOf(p.s.player.z); globe.lon = lonOf(p.s.player.x); globe.goTo(globe.lat, globe.lon, 2.6) }
  globe.onPick = (a, b) => place(a, b); const pool: HTMLElement[] = []; let last = ''
  globe.onFrame = () => {
    const put = (o: { x: number; y: number; on: boolean }, lat: number, lon: number) => { const v = globe.screen(lat, lon); o.on = !!v; if (v) { o.x = v[0]; o.y = v[1] } }
    if (ui.started) put(me, latOf(p.s.player.z), lonOf(p.s.player.x)); if (spot.name) put(spot, spot.lat, spot.lon)
    // Names: the more important ones first, without touching each other.
    const key = `${globe.lat.toFixed(2)},${globe.lon.toFixed(2)},${globe.dist.toFixed(3)},${ui.set.lang}`; if (key === last) return
    last = key; const side = names.value!.parentElement!.querySelector('.side')!.getBoundingClientRect(); const used: [number, number, number][] = [], most = globe.dist > 2.8 ? 1 : globe.dist > 1.8 ? 3 : globe.dist > 1.35 ? 5 : 8; let n = 0
    for (const v of ranked) { if (n > 46 || v[5] > most + (v[0] === 'c' ? 0 : 1)) break; const s = globe.screen(v[3], v[4]); if (!s || (s[0] > side.left - 40 && s[0] < side.right + 40 && s[1] > side.top - 16 && s[1] < side.bottom + 16) || s[0] < 0 || s[1] < 20 || s[0] > innerWidth || s[1] > innerHeight - 20) continue; const w = name(v).length * 6.4 + 14; if (used.some(u => Math.abs(u[0] - s[0]) < (u[2] + w) / 2 && Math.abs(u[1] - s[1]) < 17)) continue; used.push([s[0], s[1], w]); let el = pool[n]; if (!el) { el = document.createElement('span'); pool.push(el); names.value!.append(el) } el.className = `k-${v[0]}`; el.textContent = name(v); el.style.display = ''; el.style.transform = `translate(-50%,-50%) translate(${s[0]}px,${s[1]}px)`; n++ }
    for (let i = n; i < pool.length; i++) pool[i]!.style.display = 'none'
  }
})
const ranked = [...p.s.places.list].filter(v => v[0] !== 'r').sort((a, b) => a[5] + (a[0] === 'n' ? -1.5 : a[0] === 'c' ? 0.6 : 0) - b[5] - (b[0] === 'n' ? -1.5 : b[0] === 'c' ? 0.6 : 0))
onBeforeUnmount(() => globe.close())
</script>
<template>
  <section class="map">
    <canvas ref="canvas" /><div ref="names" class="names" aria-hidden="true" />
    <span v-if="me.on" class="pin me" :style="{ transform: `translate(${me.x}px,${me.y}px)` }"><b>{{ t('you') }}</b></span>
    <div v-if="spot.on && spot.name" class="pin" :style="{ transform: `translate(${spot.x}px,${spot.y}px)` }"><button class="main" @click="go">{{ t('land') }}<small>{{ spot.name }}</small></button></div>
    <div class="side" :class="{ over: ui.started || spot.on }">
      <h1>Orbe</h1><p class="tag">{{ t('tagline') }}</p>
      <section v-if="ui.gift" class="gift"><canvas :ref="giftArt" width="240" height="170" /><div><h2>{{ t('giftTitle') }}</h2><p>{{ ui.gift.name[ui.set.lang] }}</p><div class="row"><button class="main" @click="s.keepGift(true)">{{ t('giftBuild') }}</button><button @click="s.keepGift(false)">{{ t('giftKeep') }}</button></div></div></section>
      <p v-if="ui.word" class="warn" role="status">{{ t(ui.word) }}</p><p v-if="!ui.storeOk" class="warn">{{ t(ui.storeWhy) }}</p>
      <div class="find">
        <input v-model="q" type="search" :placeholder="t('search')" :aria-label="t('search')" @keydown.enter="enter" @keydown.down.prevent="at = Math.min(at + 1, found.length - 1)" @keydown.up.prevent="at = Math.max(0, at - 1)">
        <ul v-if="q"><li v-for="(v, i) in found" :key="i"><button :class="{ on: i === at }" @click="choose(v)">{{ name(v) }}</button></li><li v-if="!found.length" class="none">{{ t('none') }}</li></ul>
      </div>
      <button v-if="ui.started" class="main wide" @click="s.play()">{{ ui.playing ? t('back') : t('continue') }}</button>
      <button class="wide" :class="{ main: !ui.started }" @click="s.startLesson()">{{ t('lesson') }}<small>{{ t('lessonWhy') }}</small></button>
      <p v-if="ui.broken" class="warn">{{ t('broken') }}</p><p v-else-if="ui.arrived < 1" class="arrive" role="status">{{ t(ui.waiting ? 'soon' : 'arriving', { n: Math.floor(ui.arrived * 100) }) }}<i :style="{ width: ui.arrived * 100 + '%' }" /></p>
      <h2>{{ t('ideas') }}</h2>
      <div class="ideas"><button v-for="v in ideas" :key="v[1]" @click="idea(v)">{{ ui.set.lang === 'pt' ? v[0] : v[1] }}</button></div>
      <p class="foot"><button class="link" @click="ui.set.lang = ui.set.lang === 'pt' ? 'en' : 'pt'">{{ ui.set.lang === 'pt' ? 'English' : 'Português' }}</button></p>
    </div>
  </section>
</template>
