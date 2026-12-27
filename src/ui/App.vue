<script setup lang="ts">
import { computed, onMounted, ref, watchEffect } from 'vue'
import { KITS } from '../game/kits.ts'
import { allCells, type Kit } from '../game/model.ts'
import { partCells, PARTS, type Part } from '../game/parts.ts'
import { M, MATERIALS, material, SHAPES, WATER, type Material } from '../world/blocks.ts'
import { blockIcon, drawKit } from './iso.ts'
import Map from './Map.vue'
import { t, TOOLS, ui, type Session } from './session.ts'
const p = defineProps<{ s: Session; early: HTMLImageElement; lon: number }>()
const s = p.s, lang = computed(() => ui.set.lang), label = (m: Material | undefined) => m?.[lang.value] ?? '', labels = ref<HTMLElement>(), sure = ref(''), file = ref<HTMLInputElement>(), waiting = ref(''), fileFor = ref('')
const KEY: Record<string, string> = { block: 'B', line: 'L', floor: 'J', wall: 'K', room: 'O', box: 'I', part: 'Tab', copy: 'C', paste: 'V' }
const ART: Record<string, string> = { block: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9', line: 'M4 20L20 4M3 17h4v4H3zM17 3h4v4h-4z', floor: 'M3 15l9-5 9 5-9 5zM7.500 12.500l9 5M16.500 12.500l-9 5', wall: 'M4 5h16v14H4zM4 9.700h16M4 14.300h16M9 5v4.700M15 9.700v4.600M9 14.300V19', room: 'M4 4h16v16H4zM8 8h8v8H8z', box: 'M4 4h16v16H4zM4 10L10 4M4 16L16 4M6 20L20 6M12 20l8-8M18 20l2-2', copy: 'M8 8h12v12H8zM16 8V4H4v12h4', paste: 'M6 5h12v16H6zM9 3h6v4H9zM12 10v8M9 15l3 3 3-3', part: 'M3 20V11h7v9zM10 20V7h11v13zM10 13h11M15 20v-4h3v4M3 15h7', twin: 'M12 3v18M9 7L4 12l5 5zM15 7l5 5-5 5z', left: 'M14 6l-6 6 6 6', right: 'M10 6l6 6-6 6', undo: 'M8 5L4 9l4 4M4 9h10a5 5 0 010 10h-4', redo: 'M16 5l4 4-4 4M20 9H10a5 5 0 000 10h4', map: 'M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c-6 6-6 12 0 18 6-6 6-12 0-18', kits: 'M4 20V10l8-6 8 6v10zM9 20v-6h6v6', materials: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', menu: 'M4 7h16M4 12h16M4 17h16', help: 'M9 9a3 3 0 114 3c-1 .5-1 1-1 2.500M12 17.500v.5', up: 'M12 20V5M6 11l6-6 6 6', down: 'M12 4v15M6 13l6 6 6-6', turn: 'M19 12a7 7 0 11-2-5M19 4v4h-4', fly: 'M3 14c6 0 8-8 9-8s3 8 9 8c-5 1-7 1-9 5-2-4-4-4-9-5' }
const groups = ['ground', 'stone', 'wood', 'wall', 'roof', 'light', 'green', 'plant'] as const, of = (g: string) => MATERIALS.filter(m => m.group === g && !m.hidden)
const hint = computed(() => { const k = ui.touch ? 't' : 'h'; if (ui.kitting) return t(`${k}Kit`); if (ui.step) return t(`${k}Build`); if (ui.tool === 'paste') return t(`${k}Paste`); if (ui.tool === 'part') return t(`${k}Part`); if (ui.tool === 'block' && ui.slots[ui.slot] === WATER) return t(`${k}Water`); if (ui.tool === 'copy') return ui.touch ? t('tCopy') : t(ui.anchor ? 'hCopy2' : 'hCopy1'); if (ui.tool === 'block') return t(`${k}Block`); return t(ui.anchor ? `${k}Second` : `${k}First`) })
const lesson = computed(() => ui.lesson < 0 ? '' : t(`l${ui.lesson}${ui.touch && ui.lesson < 4 ? 't' : ''}`)), num = (v: number, d = 1) => v.toLocaleString(lang.value === 'pt' ? 'pt-BR' : 'en', { minimumFractionDigits: d, maximumFractionDigits: d })
const own = computed(() => ui.kits.map(k => s.kit(k.id)!).filter(Boolean)), pic = (el: unknown, k: Kit) => { if (el instanceof HTMLCanvasElement && el.dataset.k !== k.id) { el.dataset.k = k.id; drawKit(el, allCells(k), k.size) } }, facts = (k: Kit) => t('pieces', { n: allCells(k).length, s: k.steps.length })
const picPart = (el: unknown, q: Part) => { const b = M[q.like]!; if (el instanceof HTMLCanvasElement && el.dataset.k !== q.id) { el.dataset.k = q.id; const c = partCells(q, b, 2).filter(v => v[3]), lo = [0, 1, 2].map(i => Math.min(...c.map(v => v[i]!))), hi = [0, 1, 2].map(i => Math.max(...c.map(v => v[i]!))); drawKit(el, c.map(v => [v[0] - lo[0]!, v[1] - lo[1]!, v[2] - lo[2]!, v[3]] as const), [hi[0]! - lo[0]! + 1, hi[1]! - lo[1]! + 1, hi[2]! - lo[2]! + 1]) } }, nowPart = computed(() => PARTS.find(q => q.id === ui.part)!)
const pickFile = (what: string) => { fileFor.value = what; file.value!.value = ''; file.value!.click() }
const read = async () => { const f = file.value!.files?.[0]; if (!f) return; const x = await f.text(); if (fileFor.value === 'kit') s.importKit(x); else waiting.value = x }
const joy = ref({ x: 0, y: 0, id: -1 }), stick = (e: PointerEvent) => { const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); if (e.type === 'pointerdown') { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); joy.value.id = e.pointerId } if (joy.value.id !== e.pointerId) return; if (e.type === 'pointerup' || e.type === 'pointercancel') { joy.value = { x: 0, y: 0, id: -1 } } else { const x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1, l = Math.max(1, Math.hypot(x, y)); joy.value.x = x / l; joy.value.y = y / l } s.stick.x = joy.value.x; s.stick.y = joy.value.y }
const HELP = computed(() => [['W A S D', 'kMove'], [t('space'), 'kUp'], ['Q', 'kDown'], ['Shift', 'kFast'], ['F', 'kFly'], [t('mouseR'), 'kPlace'], [t('mouseL'), 'kRemove'], [t('mouseM'), 'kPick'], [t('wheel'), 'kSlot'], ['T', 'kMat'], ['X', 'kShape'], ['R', 'kTurn'], ['N', 'kMirror'], ['Tab', 'kParts'], ['0', 'symmetry'], ['Z, Y', 'kUndo'], ['B L J K O I C V', 'kTools'], ['Enter', 'kStep'], ['M', 'map'], ['U', 'kits'], ['P', 'measure'], ['Esc', 'kFree']])
onMounted(() => { s.labelRoot = labels.value! }); watchEffect(() => { document.documentElement.lang = lang.value === 'pt' ? 'pt-BR' : 'en' })
</script>
<template>
  <div ref="labels" class="labels" aria-hidden="true" />
  <template v-if="ui.playing && ui.panel !== 'map'">
    <div v-if="!ui.touch && !ui.noLock" class="cross" />
    <button class="here" :title="t('map')" @click="s.show('map')"><b>{{ ui.place }}</b><span>{{ ui.where }}, {{ ui.time }}</span></button>
    <nav class="top"><button v-for="k in (['map', 'kits', 'materials', 'help', 'menu'] as const)" :key="k" :class="{ on: ui.panel === k }" :title="t(k)" :aria-label="t(k)" @click="s.show(k)"><svg viewBox="0 0 24 24"><path :d="ART[k]" /></svg></button></nav>
    <div class="tools"><button v-for="k in TOOLS" :key="k" :class="{ on: ui.tool === k && !ui.kitting }" :disabled="k === 'paste' && !ui.hasClip" :title="t(k)" :aria-label="t(k)" @click="k === 'part' ? s.show('parts') : s.tool(k)"><svg viewBox="0 0 24 24"><path :d="ART[k]" /></svg><i v-if="!ui.touch">{{ KEY[k] }}</i></button><button :class="{ on: ui.twin }" :title="t('symmetry')" :aria-label="t('symmetry')" @click="s.mirrorMode()"><svg viewBox="0 0 24 24"><path :d="ART.twin" /></svg><i v-if="!ui.touch">0</i></button><hr><button :disabled="!ui.canUndo" :title="t('undo')" :aria-label="t('undo')" @click="s.undo()"><svg viewBox="0 0 24 24"><path :d="ART.undo" /></svg><i v-if="!ui.touch">Z</i></button><button :disabled="!ui.canRedo" :title="t('redo')" :aria-label="t('redo')" @click="s.redo()"><svg viewBox="0 0 24 24"><path :d="ART.redo" /></svg><i v-if="!ui.touch">Y</i></button></div>
    <div class="guide" v-if="lesson || ui.step">
      <p v-if="lesson">{{ lesson }}</p>
      <template v-if="ui.step"><b>{{ t('stepOf', { a: ui.step.a, b: ui.step.b, name: ui.step.name[lang] }) }}</b><span>{{ t('left', { n: ui.step.left }) }}</span></template>
      <div class="row"><button v-if="ui.step" @click="s.fillStep()">{{ t('fillStep') }}</button><button v-if="ui.step && ui.lesson < 0" class="link" @click="s.dropBuilding()">{{ t('leaveKit') }}</button><button v-if="ui.lesson >= 0" class="link" @click="ui.lesson < 4 && s.cancel(); ui.lesson = -1">{{ t(ui.lesson === 4 ? 'fine' : 'skip') }}</button></div>
    </div>
    <div class="bottom">
      <div v-if="ui.tool === 'part'" class="tray"><button :aria-label="t('before')" @click="s.nextPart(-1)"><svg viewBox="0 0 24 24"><path :d="ART.left" /></svg></button><button class="now" :title="t('allParts')" @click="s.show('parts')"><canvas :key="ui.part" :ref="el => picPart(el, nowPart)" width="96" height="72" />{{ nowPart.name[lang] }}</button><button :aria-label="t('after')" @click="s.nextPart(1)"><svg viewBox="0 0 24 24"><path :d="ART.right" /></svg></button><button class="new" @click="s.newGrid()">{{ t('newGrid') }}</button></div>
      <p class="hint" role="status">{{ ui.note || hint }}<b v-if="(ui.anchor || ui.kitting || ui.tool === 'paste' || ui.tool === 'part') && ui.height"> {{ ui.height > 0 ? '+' : '−' }}{{ Math.abs(ui.height) }}</b></p>
      <div class="bar">
        <button class="shape" :title="`${t('kShape')} (X)`" @click="s.shape(1)"><img :src="blockIcon(9, ui.shape)" alt=""><span>{{ t(SHAPES[ui.shape]!) }}</span></button>
        <button v-for="(m, i) in ui.slots" :key="i" class="slot" :class="{ on: i === ui.slot }" :title="label(material(m))" :aria-label="label(material(m))" @click="i === ui.slot ? s.show('materials') : ui.slot = i"><img :src="blockIcon(m, ui.shape)" alt=""></button>
      </div>
      <span class="name">{{ label(material(ui.slots[ui.slot]!)) }}</span>
    </div>
    <template v-if="ui.touch && !ui.panel">
      <div class="joy" @pointerdown="stick" @pointermove="stick" @pointerup="stick" @pointercancel="stick"><i :style="{ transform: `translate(${joy.x * 36}px,${joy.y * 36}px)` }" /></div>
      <div class="pad"><button :aria-label="t('kUp')" @pointerdown.prevent="s.stick.up = 1" @pointerup="s.stick.up = 0" @pointerleave="s.stick.up = 0"><svg viewBox="0 0 24 24"><path :d="ART.up" /></svg></button><button v-if="ui.flying" :aria-label="t('kDown')" @pointerdown.prevent="s.stick.up = -1" @pointerup="s.stick.up = 0" @pointerleave="s.stick.up = 0"><svg viewBox="0 0 24 24"><path :d="ART.down" /></svg></button><button :class="{ on: ui.flying }" :aria-label="t('kFly')" @click="s.fly()"><svg viewBox="0 0 24 24"><path :d="ART.fly" /></svg></button><button :aria-label="t('kTurn')" @click="s.turn()"><svg viewBox="0 0 24 24"><path :d="ART.turn" /></svg></button><template v-if="ui.anchor || ui.kitting || ui.tool === 'paste' || ui.tool === 'part'"><button aria-label="+" @click="s.wheel(1)">+</button><button aria-label="−" @click="s.wheel(-1)">−</button></template></div>
    </template>
    <button v-if="!ui.touch && !ui.locked && !ui.noLock && !ui.panel" class="click" @click="s.lock()">{{ t('click') }}</button>
    <dl v-if="ui.set.measure" class="measure"><dt>{{ t('mFrame') }}</dt><dd>{{ num(ui.info.frame) }} ms, {{ num(1000 / (ui.info.frame || 1), 0) }} fps</dd><dt>{{ t('mSlow') }}</dt><dd>{{ num(ui.info.slow) }} ms</dd><dt>{{ t('mGen') }}</dt><dd>{{ num(ui.info.gen) }} ms</dd><dt>{{ t('mMesh') }}</dt><dd>{{ num(ui.info.mesh) }} ms</dd><dt>{{ t('mEdit') }}</dt><dd>{{ num(ui.info.edit) }} ms</dd><dt>{{ t('mMem') }}</dt><dd>{{ num(ui.info.mem, 0) }} MB</dd><dt>{{ t('mTri') }}</dt><dd>{{ num(ui.info.tri / 1000, 0) }} k</dd><dt>{{ t('mDraw') }}</dt><dd>{{ ui.info.draws }}</dd><dt>{{ t('mChunk') }}</dt><dd>{{ ui.info.chunks }}</dd><dt>{{ t('mQueue') }}</dt><dd>{{ ui.info.queue }}</dd><dt>{{ t('mSaved') }}</dt><dd>{{ num(ui.info.saved, 0) }}</dd></dl>
    <div v-if="ui.ready < 1" class="veil"><p>{{ t('loading') }}</p><i :style="{ width: `${ui.ready * 160}%` }" /></div>
    <aside v-if="ui.tool === 'paste' && ui.hasClip && !ui.panel && !ui.locked || ui.asking" class="ask"><template v-if="ui.asking"><label>{{ t('kitName') }}<input v-model="ui.kitName" maxlength="60" :placeholder="t('myKit')" @keydown.enter="s.saveKit(ui.kitName)"></label><div class="row"><button class="main" @click="s.saveKit(ui.kitName)">{{ t('save') }}</button><button @click="ui.asking = ''">{{ t('cancel') }}</button></div></template><button v-else @click="ui.asking = 'kitName'; ui.kitName = ''">{{ t('saveKit') }}</button></aside>
    <section v-if="ui.panel" class="panel" :class="ui.panel">
      <header><h2>{{ t(ui.panel) }}</h2><button class="x" :aria-label="t('close')" @click="s.show(ui.panel)">×</button></header>
      <div v-if="ui.panel === 'materials'" class="scroll">
        <div class="shapes"><button v-for="(k, i) in SHAPES" :key="k" :class="{ on: ui.shape === i }" @click="ui.shape = i"><img :src="blockIcon(material(ui.slots[ui.slot]!)?.group === 'plant' ? 40 : ui.slots[ui.slot]!, i)" alt="">{{ t(k) }}</button></div>
        <div v-for="g in groups" :key="g" class="group"><h3>{{ t(g === 'wall' ? 'wallG' : g) }}</h3><div class="grid"><button v-for="m in of(g)" :key="m.id" :class="{ on: ui.slots[ui.slot] === m.id }" @click="s.setMaterial(m)"><img :src="blockIcon(m.id)" alt="">{{ m[lang] }}</button></div></div>
      </div>
      <div v-else-if="ui.panel === 'parts'" class="scroll">
        <p>{{ t('partsWhy') }}</p>
        <template v-for="g in (['house', 'roofs', 'outside'] as const)" :key="g"><h3>{{ t(g) }}</h3><div class="pieces"><button v-for="q in PARTS.filter(v => v.group === g)" :key="q.id" :class="{ on: ui.tool === 'part' && ui.part === q.id }" @click="s.choosePart(q.id)"><canvas :ref="el => picPart(el, q)" width="150" height="110" />{{ q.name[lang] }}</button></div></template>
        <h3>{{ t('stampOwn') }}</h3><p v-if="!own.length">{{ t('ownNone') }}</p><div class="pieces"><button v-for="k in own" :key="k.id" @click="s.stamp(k.id)"><canvas :ref="el => pic(el, k)" width="150" height="110" />{{ k.name[lang] }}</button></div>
        <h3>{{ t('stampKits') }}</h3><div class="pieces"><button v-for="k in KITS" :key="k.id" @click="s.stamp(k.id)"><canvas :ref="el => pic(el, k)" width="150" height="110" />{{ k.name[lang] }}</button></div>
      </div>
      <div v-else-if="ui.panel === 'kits'" class="scroll">
        <p>{{ t('kitsWhy') }}</p>
        <div class="cards"><article v-for="k in KITS" :key="k.id"><canvas :ref="el => pic(el, k)" width="300" height="220" /><h3>{{ k.name[lang] }}</h3><p>{{ k.about?.[lang] }} <template v-if="k.place">{{ k.place[lang] }}.</template></p><small>{{ facts(k) }}</small><div class="row"><button class="main" @click="s.chooseKit(k.id)">{{ t('choose') }}</button><button v-if="k.lat !== undefined" @click="s.visit(k.id)">{{ t('visit') }}</button></div></article></div>
        <h3 class="big">{{ t('own') }}</h3><p v-if="!own.length">{{ t('ownNone') }}</p>
        <div class="cards"><article v-for="k in own" :key="k.id"><canvas :ref="el => pic(el, k)" width="300" height="220" /><h3>{{ k.name[lang] }}</h3><small>{{ facts(k) }}</small><div class="row"><button class="main" @click="s.chooseKit(k.id)">{{ t('choose') }}</button><button @click="s.stamp(k.id)">{{ t('stamp') }}</button><button @click="s.exportKit(k.id)">{{ t('exportKit') }}</button><button @click="sure === k.id ? s.removeKit(k.id) : sure = k.id">{{ t(sure === k.id ? 'removeSure' : 'remove') }}</button></div></article></div>
        <div class="row"><button v-if="ui.hasClip" @click="ui.asking = 'kitName'; ui.kitName = ''">{{ t('saveKit') }}</button><button @click="pickFile('kit')">{{ t('importKit') }}</button></div>
      </div>
      <dl v-else-if="ui.panel === 'help'" class="scroll keys"><template v-for="[k, v] in HELP" :key="v"><dt>{{ k }}</dt><dd>{{ t(v!) }}</dd></template></dl>
      <div v-else class="scroll form">
        <label>{{ t('hour') }}, {{ ui.time }}<input type="range" min="0" max="23.9" step="0.1" :value="ui.hour" @input="s.setHour(+($event.target as HTMLInputElement).value)"></label>
        <label>{{ t('season') }}, {{ ui.date }}<input v-model.number="ui.day" type="range" min="1" max="365" @input="s.dates()"></label>
        <div class="pick four"><button v-for="k in (['spring', 'summer', 'autumn', 'winter'] as const)" :key="k" :class="{ on: ui.set.seasons && ui.season === k }" @click="s.setSeason(k)">{{ t(k) }}</button></div><p class="small">{{ t('seasonNote') }}</p>
        <label class="tick"><input v-model="ui.set.seasons" type="checkbox">{{ t('seasons') }}</label><label class="tick"><input v-model="ui.set.yearRuns" type="checkbox">{{ t('yearRuns') }}</label>
        <label class="tick"><input v-model="ui.set.timeRuns" type="checkbox">{{ t('timeRuns') }}</label><label class="tick"><input v-model="ui.set.weather" type="checkbox">{{ t('weather') }}</label><label class="tick"><input v-model="ui.set.labels" type="checkbox">{{ t('labels') }}</label><label class="tick"><input v-model="ui.set.sound" type="checkbox">{{ t('sound') }}</label><label class="tick"><input v-model="ui.set.measure" type="checkbox">{{ t('measure') }}</label>
        <div class="pick"><span>{{ t('quality') }}</span><button v-for="k in (['low', 'medium', 'high'] as const)" :key="k" :class="{ on: ui.set.quality === k }" @click="s.setQuality(k)">{{ t(k) }}</button></div>
        <div class="pick"><span>{{ t('language') }}</span><button :class="{ on: lang === 'pt' }" @click="ui.set.lang = 'pt'">Português</button><button :class="{ on: lang === 'en' }" @click="ui.set.lang = 'en'">English</button></div>
        <label v-if="!ui.touch">{{ t('speed') }}<input v-model.number="ui.set.mouse" type="range" min="0.3" max="2.5" step="0.1"></label>
        <div class="row"><button @click="s.exportWorld()">{{ t('exportWorld') }}</button><button @click="pickFile('world')">{{ t('importWorld') }}</button></div>
        <div v-if="waiting" class="warn"><p>{{ t('importSure') }}</p><div class="row"><button class="main" @click="s.importWorld(waiting); waiting = ''">{{ t('replace') }}</button><button @click="waiting = ''">{{ t('cancel') }}</button></div></div>
        <p v-if="!ui.storeOk" class="warn">{{ t(ui.storeWhy) }}</p><p class="small">{{ t('sources') }}</p>
      </div>
    </section>
    <input ref="file" type="file" accept=".json,application/json" hidden @change="read">
  </template>
  <Map v-if="ui.panel === 'map'" :s="s" :early="early" :lon="lon" />
</template>
