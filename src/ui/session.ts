import { reactive, shallowRef } from 'vue'
import { blockTextures } from '../render/textures.ts'
import { Stream } from '../render/stream.ts'
import { QUALITY, View } from '../render/view.ts'
import { Building, type Site } from '../game/building.ts'
import { emptied, poured } from '../game/flood.ts'
import { History, type Cell } from '../game/history.ts'
import { KITS } from '../game/kits.ts'
import { allCells, copyOf, kitOf, mirrorModel, moved, readKit, turnModel, twin, type Twin, writeKit, type Kit, type Model } from '../game/model.ts'
import { flips, partCells, partOf, PARTS, roomAt, STEP } from '../game/parts.ts'
import { fromLink, toLink } from '../game/link.ts'
import { Places } from '../game/places.ts'
import { Player } from '../game/player.ts'
import { pack, readWorld, Store, unpack, writeWorld, type Saved } from '../game/save.ts'
import { cellsOf, facing, placeAt, TOOLS, type P3, type Tool } from '../game/shapes.ts'
import { weatherAt } from '../game/weather.ts'
import { isGreen, isPlant, isWater, M, material, matOf, Shape, shapeOf, WATER, type Material } from '../world/blocks.ts'
import { newColumn, type Earth } from '../world/earth.ts'
import { latOf, lonOf, W, wrapX, xOf, zOf } from '../world/geo.ts'
import { dayOf, seasonAt, seasonMap, type SeasonName } from '../world/season.ts'
import { World, type Hit } from '../world/store.ts'
import { hourFor, localHour, sunAt } from '../world/sun.ts'
import { say, type Lang } from './text.ts'
import { Sound } from './sound.ts'

export type Panel = '' | 'map' | 'materials' | 'kits' | 'menu' | 'help' | 'parts' | 'credits' | 'tools'
export type Settings = { lang: Lang; quality: 'low' | 'medium' | 'high'; mouse: number; labels: boolean; sound: boolean; weather: boolean; timeRuns: boolean; seasons: boolean; yearRuns: boolean; measure: boolean; aim: boolean }
const REACH = 40, touch = matchMedia('(pointer: coarse)').matches
export const ui = reactive({
  panel: 'map' as Panel, playing: false, ready: 0, arrived: 0, broken: false, waiting: false, locked: false, noLock: false, touch, tool: 'block' as Tool, slots: ['plank', 'plaster', 'brick', 'ashlar', 'trunk', 'claytile', 'glass', 'lamp', 'meadow'].map(k => M[k]!), slot: 0, shape: 0, height: 0, anchor: false, hasClip: false, part: 'wall', twin: false, photo: false, held: 0, word: '', zoom: 72, share: null as null | { id: string; name: string; link: string; state: 'wait' | 'ok' | 'big'; copied: boolean }, gift: null as null | Kit, asking: '' as '' | 'kitName', kitName: '',
  place: '', where: '', time: '', note: '', noteAt: 0, step: null as null | { a: number; b: number; name: { pt: string; en: string }; left: number; total: number }, kitting: false, far: false, lesson: -1, learned: 0, canUndo: false, canRedo: false, kits: [] as { id: string; name: { pt: string; en: string }; n: number; s: number }[], flying: true, hour: 9, day: 105, season: 'spring' as SeasonName, date: '', storeOk: true, storeWhy: 'noStore', started: false,
  set: { lang: navigator.language.startsWith('pt') ? 'pt' : 'en', quality: touch ? 'low' : 'medium', mouse: 1, labels: true, sound: true, weather: true, timeRuns: true, seasons: true, yearRuns: false, measure: false, aim: false } as Settings,
  info: { frame: 0, slow: 0, gen: 0, mesh: 0, edit: 0, mem: 0, tri: 0, draws: 0, chunks: 0, queue: 0, saved: 0 },
})
export const t = (k: string, p?: Record<string, string | number>) => { const s = say(ui.set.lang, k, p); return p?.n === 1 ? s.replace('1 blocos', '1 bloco').replace('1 blocks', '1 block').replace('Faltam 1 peças', 'Falta 1 peça').replace('1 pieces', '1 piece') : s }
const avg = (l: number[]) => l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0

/** True when no other page of this browser has the world open. The right to write is kept until the page closes. */
async function onlyPage(): Promise<boolean> {
  if (!navigator.locks) return true
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 1500) // After a reload the old page needs a moment.
  return new Promise(ok => { navigator.locks.request('orbe-world', { signal: stop.signal }, () => { clearTimeout(timer); ok(true); return new Promise<void>(() => {}) }).catch(() => ok(false)) })
}
export class Session {
  readonly world = new World(); readonly player = new Player(); readonly history = new History(this.world); stream!: Stream; view!: View; earth!: Earth; readonly picture = shallowRef<HTMLCanvasElement | null>(null); private later: (() => void) | null = null; readonly sound = new Sound()
  private readonly keys = new Set<string>(); private readonly unsaved = new Set<number>(); private store: Store | null = null; private hours = 12; private last = performance.now(); private frames: number[] = []; private readonly col = newColumn()
  private anchor: P3 | null = null; private anchorKind: 'place' | 'remove' = 'place'; private extra = 0; private lift = 0; private clip: Model | null = null; private placing: Kit | null = null; private pasteTurn = 0; private pasteFlip = false; private building: Building | null = null
  private ghostKey = ''; private cursor: [number, number] | null = null; private button = 0; private buttonAt = 0; private wait = 0; private looked = 0; private walked = 0; private saveAt = 0; private slowAt = 0; private sky = { cover: 0.25, rain: 0, snow: 0, dust: 0 }; private busy = 0; private again = false; private whole = false; private stroke = false; private made = 0; private grid: P3 | null = null; private sym: Twin | null = null
  /** Stick of the touch screen. */
  readonly stick = { x: 0, y: 0, up: 0 }; own: Kit[] = []; labels: { el: HTMLElement; x: number; y: number; z: number }[] = []; labelRoot: HTMLElement | null = null
  constructor(readonly canvas: HTMLCanvasElement, readonly places: Places) { this.world.onEdit = k => this.unsaved.add(k) }
  /** The data of the Earth is here: the world can be drawn. */
  arrive(earth: Earth, rivers: [number, number[]][]) {
    const cores = navigator.hardwareConcurrency || 4; this.earth = earth; this.stream = new Stream(this.world, touch ? 2 : Math.max(1, Math.min(5, cores - 2)), rivers, earth)
    this.view = new View(this.canvas, this.world, this.stream, blockTextures(touch ? 2 : 8)); this.view.setClimate(seasonMap((x, z) => earth.climate(x, z))); this.view.setQuality(QUALITY[ui.set.quality]); addEventListener('resize', () => this.view.resize()); requestAnimationFrame(this.loop)
    ui.arrived = 1; ui.waiting = false; const f = this.later; this.later = null; f?.()
  }
  /** Runs now, or as soon as the Earth is here. Only the last wish counts. */
  private when(f: () => void) { if (this.earth) f(); else { this.later = f; ui.waiting = true } }
  async open() {
    // Only one page may write. A second one shows the world, but does not save.
    const first = await onlyPage()
    try { const s = await Store.open(); this.take(await s.load()); if (first) this.store = s; else { ui.storeOk = false; ui.storeWhy = 'otherPage' } } catch { ui.storeOk = false }
    this.listen(); await this.readAddress(); addEventListener('hashchange', () => void this.readAddress())
  }
  // --- Saving ---
  private take(s: Saved) {
    for (const [k, v] of s.chunks) this.world.restore(k, unpack(v))
    const m = s.meta as { settings?: Partial<Settings>; player?: { x: number; y: number; z: number; yaw: number; pitch: number; flying: boolean }; kits?: string[]; kitIds?: string[]; site?: Site | null; slots?: number[]; grid?: number[]; hours?: number; day?: number }
    if (m.settings) for (const k of Object.keys(ui.set) as (keyof Settings)[]) if (typeof m.settings[k] === typeof ui.set[k]) (ui.set as Record<string, unknown>)[k] = m.settings[k]
    if (!(ui.set.quality in QUALITY)) ui.set.quality = 'medium'
    if (Array.isArray(m.kits)) this.own = m.kits.map((k, i) => readKit(String(k), typeof m.kitIds?.[i] === 'string' && /^own\w+$/.test(m.kitIds[i]!) ? m.kitIds[i]! : `own${i}`)).filter(k => k !== null)
    if (Array.isArray(m.slots)) m.slots.slice(0, 9).forEach((v, i) => { if (material(v)) ui.slots[i] = v })
    if (Array.isArray(m.grid) && m.grid.length === 3 && m.grid.every(v => Number.isInteger(v))) this.grid = m.grid as P3
    if (typeof m.hours === 'number' && isFinite(m.hours)) this.hours = m.hours
    if (typeof m.day === 'number' && m.day >= 1 && m.day <= 365) ui.day = m.day
    const p = m.player; if (p && [p.x, p.y, p.z, p.yaw, p.pitch].every(v => typeof v === 'number' && isFinite(v))) { Object.assign(this.player, { x: wrapX(p.x), y: p.y, z: p.z, yaw: p.yaw, pitch: p.pitch, flying: !!p.flying }); ui.started = true }
    if (m.site && [m.site.x, m.site.y, m.site.z, m.site.turns].every(v => Number.isInteger(v))) { const k = this.kit(m.site.kit); if (k) this.begin(new Building(k, m.site)) }
    this.listKits()
  }
  private meta(): Record<string, unknown> { const p = this.player; return { settings: { ...ui.set }, player: ui.started ? { x: wrapX(p.x), y: p.y, z: p.z, yaw: p.yaw, pitch: p.pitch, flying: p.flying } : undefined, kits: this.own.map(writeKit), kitIds: this.own.map(k => k.id), site: this.building && !this.building.done ? { ...this.building.site } : null, slots: [...ui.slots], grid: this.grid ? [...this.grid] : null, hours: this.hours, day: ui.day } }
  /** Saves what changed. With `now` it does not wait for a save that is still running: the page may close. */
  async save(now = false) {
    if (!this.store) return
    if (this.busy && !now) { this.again = true; return }
    this.busy++; const whole = this.whole, keys = [...(whole ? this.world.edits.keys() : this.unsaved)].filter(k => this.world.edits.has(k)); this.unsaved.clear(); this.whole = false
    const chunks = keys.map(k => [k, pack(this.world.edits.get(k)!)] as [number, Uint32Array])
    try { await (whole ? this.store.replace({ chunks: new Map(chunks), meta: this.meta() }) : this.store.write(chunks, this.meta())); ui.storeOk = true } catch { if (whole) this.whole = true; keys.forEach(k => this.unsaved.add(k)); if (ui.storeOk) this.note('saveFail'); ui.storeOk = false }
    this.busy--; if (!this.busy && this.again) { this.again = false; void this.save() }
  }
  exportWorld() { this.download(writeWorld({ chunks: new Map([...this.world.edits].map(([k, e]) => [k, pack(e)])), meta: this.meta() }), 'orbe-world.json') }
  async importWorld(text: string) {
    const s = readWorld(text); if (!s) { this.note('worldBad'); return }
    this.history.clear(); this.dropBuilding(); this.world.edits.clear(); this.world.lamps.clear(); this.unsaved.clear(); this.stream.clear(); this.take(s); this.view.setQuality(QUALITY[ui.set.quality]); this.note('worldIn')
    this.whole = true; await this.save()
  }
  private download(text: string, name: string) { this.give(new Blob([text], { type: 'application/json' }), name) }
  note(k: string, p?: Record<string, string | number>) { ui.note = t(k, p); ui.noteAt = performance.now() }

  // --- Places ---
  ground(x: number, z: number) { this.earth.column(Math.floor(x), Math.floor(z), this.col); return Math.max(this.col.y, this.col.w) + 1 }
  /** Lands at a place. The local time becomes a good morning, unless `hour` says something else. */
  land(lat: number, lon: number, o: { up?: number; yaw?: number; pitch?: number; hour?: number } = {}) {
    if (!this.earth) { this.when(() => this.land(lat, lon, o)); return }
    this.stream.clear(); const p = this.player; p.x = xOf(lon); p.z = zOf(lat); p.y = this.ground(p.x, p.z) + (o.up ?? 26); p.yaw = o.yaw ?? 0; p.pitch = o.pitch ?? -0.3; p.vx = p.vy = p.vz = 0; p.flying = true
    this.hours = Math.floor(this.hours / 24) * 24 + 24 + hourFor(p.x, o.hour ?? 9.2); ui.started = true; ui.ready = 0; ui.lesson = -1; this.unmirror(); this.cancel(); this.play()
  }
  /** The flattest dry place near a point. */
  flat(lat: number, lon: number, r = 90, size = 9): [number, number] {
    const X = xOf(lon), Z = zOf(lat); let best = 1e9, out: [number, number] = [lat, lon]
    for (let j = -r; j <= r; j += 6) for (let i = -r; i <= r; i += 6) { let lo = 999, hi = 0, bad = 0; for (let b = -size; b <= size; b += 3) for (let a = -size; a <= size; a += 3) { this.earth.column(Math.floor(X + i + a), Math.floor(Z + j + b), this.col); lo = Math.min(lo, this.col.y); hi = Math.max(hi, this.col.y); if (this.col.w) bad += 3; bad += this.col.tree } const v = (hi - lo) * 6 + bad + Math.hypot(i, j) * 0.02; if (v < best) { best = v; out = [latOf(Z + j), lonOf(X + i)] } }
    return out
  }
  /** A place just south of the nearest water. */
  private shore(lat: number, lon: number): [number, number] {
    const X = Math.floor(xOf(lon)), Z = Math.floor(zOf(lat)); let best = 1e9, x = X, z = Z
    for (let j = -80; j <= 80; j += 2) for (let i = -80; i <= 80; i += 2) { const d = Math.hypot(i, j); if (d >= best) continue; this.earth.column(X + i, Z + j, this.col); if (this.col.w) { best = d; x = X + i; z = Z + j } }
    return [latOf(z + 13), lonOf(x)]
  }
  play() { if (!this.earth) { this.when(() => this.play()); return } ui.panel = ''; ui.word = ''; ui.playing = true; this.sound.wake(); if (!touch) this.lock() }
  lock() { if (touch || ui.photo || ui.noLock) return; try { const r = this.canvas.requestPointerLock() as unknown as Promise<void> | undefined; r?.catch(() => this.noLock()) } catch { this.noLock() } }
  private refused = 0; private wasLocked = false
  /** A browser may refuse once, for example just after Escape. Only a browser that always refuses gets the other controls. */
  private noLock() { if (this.wasLocked && ++this.refused < 4) return; if (!ui.noLock) { ui.noLock = true; this.note('dragHint') } }
  /** Lets go of all keys, buttons and sticks. */
  private release() { this.keys.clear(); this.button = 0; this.stick.x = this.stick.y = this.stick.up = 0; ui.held++ }
  /** Is something open that takes the keys and the clicks? */
  private get closed() { return !!ui.panel || !!ui.share || !!ui.asking }
  show(p: Panel) { ui.panel = ui.panel === p ? '' : p; if (ui.panel) { this.release(); document.exitPointerLock?.() } else this.lock() }
  startLesson() { if (!this.earth) { this.when(() => this.startLesson()); return } const [a, b] = this.flat(-34.35, -54.2); this.land(a, b, { up: 14, pitch: -0.35, hour: 9.5 }); ui.lesson = 0; this.looked = this.walked = 0 }

  // --- Kits ---
  kit(id: string): Kit | undefined { return KITS.find(k => k.id === id) ?? this.own.find(k => k.id === id) }
  private listKits() { ui.kits = this.own.map(k => ({ id: k.id, name: { ...k.name }, n: allCells(k).length, s: k.steps.length })) }
  chooseKit(id: string) { const k = this.kit(id); if (!k) return; this.dropBuilding(); this.cancel(); this.placing = k; ui.kitting = true; this.play() }
  visit(id: string) { const k = this.kit(id); if (!k || k.lat === undefined) return; const [a, b] = id === 'stilts' || id === 'bridge' || id === 'torii' ? this.shore(k.lat, k.lon!) : this.flat(k.lat, k.lon!, 60); this.land(a, b, { up: 16 }); this.dropBuilding(); this.placing = k; ui.kitting = true }
  saveKit(name: string, stay = false) { if (!this.clip) return; const k = kitOf(this.clip, this.newId(), name.trim().slice(0, 60) || t('myKit')); if (!readKit(writeKit(k), k.id)) { this.note('kitBig'); ui.asking = ''; return } this.own.push(k); this.listKits(); this.note('kitSaved'); ui.asking = ''; void this.save(); if (ui.panel === '' && !stay) this.lock() }
  exportKit(id: string) { const k = this.kit(id); if (k) this.download(writeKit(k), `${k.name[ui.set.lang].normalize('NFD').replace(/[^\w]+/g, '-').toLowerCase() || 'kit'}.orbe.json`) }
  private newId() { return `own${Date.now().toString(36)}${(this.made++).toString(36)}` }
  // --- Sharing: a file, or a link that holds the whole building. Nothing goes to a server. ---
  async share(id: string) {
    const k = this.kit(id); if (!k) return; ui.share = { id, name: k.name[ui.set.lang], link: '', state: 'wait', copied: false }; const t = await toLink(k, ui.set.lang); if (ui.share?.id !== id) return
    const home = location.protocol === 'file:' ? 'https://ricardozambon.github.io/orbe/' : location.origin + location.pathname; ui.share.link = t ? `${home}#k=${t}` : ''; ui.share.state = t ? 'ok' : 'big'
  }
  async copyLink(field: HTMLInputElement | null) { if (!ui.share) return; try { await navigator.clipboard.writeText(ui.share.link) } catch { field?.select(); try { document.execCommand('copy') } catch { return } } if (ui.share) ui.share.copied = true }
  /** Shares what was just copied: it becomes an own kit first. */
  shareClip() { if (!this.clip) return; const n = this.own.length; this.saveKit(t('myKit'), true); if (this.own.length > n) void this.share(this.own[n]!.id) }
  /** Looks for a building in the address of the page. */
  async readAddress() { const m = /^#k=([\w-]+)$/.exec(location.hash); if (!m) return; const k = await fromLink(m[1]!, this.newId()); history.replaceState(null, '', location.pathname + location.search); if (k) { ui.gift = k; ui.panel = 'map' } else { ui.word = 'linkBad'; ui.panel = 'map' } }
  keepGift(build: boolean) {
    const k = ui.gift; if (!k) return; this.own.push({ ...k, id: k.id }); this.listKits(); ui.gift = null; void this.save(); if (!build) { ui.word = 'giftKept'; return }
    this.when(() => { if (!ui.started) { const [a, b] = this.flat(-34.35, -54.2, 90, Math.min(24, Math.max(9, k.size[0] >> 1))); this.land(a, b, { up: 12 + k.size[1] / 2, pitch: -0.5 }) } this.stamp(k.id) })
  }
  // --- Photos ---
  photoMode() { ui.photo = !ui.photo; ui.panel = ''; this.cancel(); this.release(); this.cursor = null; this.view.marks(!ui.photo); ui.zoom = this.view.camera.aspect < 1 ? 84 : 72; this.view.zoom(null); if (ui.photo) document.exitPointerLock?.(); else this.lock() }
  zoom(v: number) { ui.zoom = Math.max(18, Math.min(100, v)); this.view.zoom(ui.zoom) }
  async takePhoto(send = false) {
    this.note('photoWait'); await new Promise(ok => setTimeout(ok, 60)); const blob = await this.view.photo(() => this.draw(0)); if (!blob) return; const name = `orbe-${ui.place.normalize('NFD').replace(/ \(.*/, '').replace(/[^\w]+/g, '-').toLowerCase() || 'foto'}.png`, file = new File([blob], name, { type: 'image/png' })
    if (send) { try { await navigator.share({ files: [file] }) } catch { /* The player closed the list. */ } return }
    this.give(blob, name); this.note('photoDone'); this.sound.tick()
  }
  private give(b: Blob, name: string) { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000) }
  importKit(text: string) { const k = readKit(text, this.newId()); if (!k) { this.note('kitBad'); return } this.own.push(k); this.listKits(); this.note('kitSaved'); void this.save() }
  removeKit(id: string) { this.own = this.own.filter(k => k.id !== id); if (this.building?.kit.id === id) this.dropBuilding(); this.listKits(); void this.save() }
  private begin(b: Building) { this.building = b; b.check(this.world); this.align(); this.stepInfo() }
  /** Around the edge of the map the same place has two numbers. The building takes the one near the player. */
  private align() { const b = this.building; if (!b) return; const off = Math.round((this.player.x - b.site.x) / W) * W; if (off) { this.building = new Building(b.kit, { ...b.site, x: b.site.x + off }); this.building.check(this.world); this.stepInfo() } }
  dropBuilding() { this.building = null; ui.step = null; this.ghostKey = '' }
  private stepInfo() { const b = this.building; ui.step = b && !b.done ? { a: b.step + 1, b: b.steps.length, name: b.steps[b.step]!.name, left: b.left.length, total: b.total } : null; this.ghostKey = '' }
  private watchBuilding() {
    this.align(); const b = this.building; if (!b) return
    // Land that is not loaded says nothing about the building.
    if (!b.steps[Math.min(b.step, b.steps.length - 1)]!.cells.every(([x, , z]) => this.world.loaded(x, z)) || !this.world.loaded(b.site.x, b.site.z)) return
    if (b.check(this.world)) { this.stepInfo(); if (b.done) { this.note('kitDone', { name: b.kit.name[ui.set.lang] }); this.sound.done(); if (ui.lesson === 3) ui.lesson = 4; this.dropBuilding(); void this.save() } }
  }
  fillStep() { const b = this.building; if (!b || b.done) return; const n = this.history.apply(b.left); if (n) this.sound.place(); this.watchBuilding() }

  // --- Tools ---
  tool(k: Tool) { this.cancel(); if (k === 'paste' && !this.clip) { this.note('hEmpty'); k = 'copy' } ui.tool = k }
  /** Chooses a large piece. */
  choosePart(id: string) { const p = partOf(id); if (!p) return; this.cancel(); ui.part = id; ui.tool = 'part'; const at = ui.slots.indexOf(M[p.like]!); if (at >= 0) ui.slot = at; else ui.slots[ui.slot] = M[p.like]!; this.play() }
  nextPart(d: number) { const i = PARTS.findIndex(p => p.id === ui.part); ui.part = PARTS[(i + d + PARTS.length) % PARTS.length]!.id; this.pasteTurn = 0; this.ghostKey = '' }
  /** The next piece starts a new grid where the player aims. */
  newGrid() { this.grid = null; this.ghostKey = ''; this.note('gridNew') }
  /** Uses a kit or an own piece as a stamp. */
  stamp(id: string) { const k = this.kit(id); if (!k) return; this.cancel(); this.clip = { size: k.size, steps: k.steps }; ui.hasClip = true; ui.tool = 'paste'; this.play() }
  /** Everything is also built on the other side of a mirror that stands where the player aims. */
  private unmirror() { this.sym = null; ui.twin = false; this.view?.mirror(null); this.ghostKey = '' }
  mirrorMode() { if (this.sym) { this.unmirror(); this.note('twinOff') } else { const h = this.hit(); if (!h) { this.note('twinAim'); return } this.sym = facing(this.player.yaw) & 1 ? { axis: 'z', at: h.z * 2 } : { axis: 'x', at: h.x * 2 }; ui.twin = true; this.note('twinOn') } this.view.mirror(this.sym && { ...this.sym, x: this.player.x, y: this.player.y, z: this.player.z }); this.ghostKey = '' }
  /** Stops what is half done. Returns true when there was something. */
  cancel(): boolean { const was = !!this.anchor || !!this.placing; this.anchor = null; ui.anchor = false; this.lift = ui.height = 0; this.placing = null; ui.kitting = false; this.extra = 0; this.pasteTurn = 0; this.pasteFlip = false; this.ghostKey = ''; return was }
  turn() { if (this.placing || ui.tool === 'paste' || ui.tool === 'part') this.pasteTurn = this.pasteTurn + 1 & 3; else this.extra = this.extra + 1 & 3; this.ghostKey = '' }
  mirror() { this.pasteFlip = !this.pasteFlip; this.ghostKey = '' }
  shape(d: number) { if (ui.tool === 'part') { this.nextPart(d); return } ui.shape = (ui.shape + d + 7) % 7; this.extra = 0; this.ghostKey = '' }
  fly() { this.player.flying = !this.player.flying; this.player.vy = 0; this.note(this.player.flying ? 'flyOn' : 'flyOff') }
  wheel(d: number) { if (this.anchor || this.placing || ui.tool === 'paste' || ui.tool === 'part') { this.lift += d; ui.height = this.lift; this.ghostKey = '' } else { ui.slot = (ui.slot - d + 9) % 9 } }
  setMaterial(m: Material) { ui.slots[ui.slot] = m.id; if (ui.tool === 'copy' || ui.tool === 'paste') this.tool('block'); this.ghostKey = '' }
  pick() { const h = this.hit(); if (!h) return; const m = matOf(h.b), i = ui.slots.indexOf(m); if (i >= 0) ui.slot = i; else ui.slots[ui.slot] = m; ui.shape = shapeOf(h.b) < 7 ? shapeOf(h.b) : 0; this.sound.tick() }
  undo() { this.stroke = false; const g = this.history.undo(); if (g) { this.note('undone', { n: g.length }); this.sound.tick() } }
  redo() { const g = this.history.redo(); if (g) { this.note('redone', { n: g.length }); this.sound.tick() } }

  private dir(): [number, number, number] {
    const p = this.player, c = Math.cos(p.pitch); if (!this.cursor) return [-Math.sin(p.yaw) * c, Math.sin(p.pitch), -Math.cos(p.yaw) * c]
    const tan = Math.tan(this.view.camera.fov * Math.PI / 360), x = (this.cursor[0] / innerWidth * 2 - 1) * tan * this.view.camera.aspect, y = (1 - this.cursor[1] / innerHeight * 2) * tan, l = Math.hypot(x, y, 1), sp = Math.sin(p.pitch), cp = c, dy = (y * cp + sp) / l, dz = (y * sp - cp) / l, dx = x / l, s = Math.sin(p.yaw), k = Math.cos(p.yaw)
    return [dx * k + dz * s, dy, -dx * s + dz * k]
  }
  private hit(): Hit | null { const p = this.player, [a, b, c] = this.dir(); return this.world.ray(p.x, p.eyeY, p.z, a, b, c, ui.tool === 'block' && !this.placing ? REACH : 96) }
  /** First missing piece of the kit on the view line, if nothing solid is before it. */
  private piece(): Cell | null {
    const b = this.building; if (!b || b.done) return null
    const p = this.player, [dx, dy, dz] = this.dir(), h = this.hit(), far = Math.min(REACH, h ? h.t + 0.6 : REACH), map = new Map(b.left.map(c => [`${c[0]},${c[1]},${c[2]}`, c])); if (b.left.length === 0) return null
    for (let d = 0; d <= far; d += 0.05) { const c = map.get(`${Math.floor(p.x + dx * d)},${Math.floor(p.eyeY + dy * d)},${Math.floor(p.z + dz * d)}`); if (c) return c } return null
  }
  private mat() { return ui.slots[ui.slot]! }
  private wetHit(): Hit | null { const p = this.player, [a, b, c] = this.dir(); return this.world.ray(p.x, p.eyeY, p.z, a, b, c, REACH, true) }
  private newBlock(h: Hit) { if (this.mat() === WATER) return placeAt(h, WATER, 0, 0, 0); const plant = material(this.mat())?.group === 'plant'; return plant ? placeAt(h, this.mat(), Shape.plant, 0, 0) : placeAt(h, this.mat(), ui.shape, this.player.yaw, this.extra) }
  /** End point of a two-click tool: on the level of the first point. */
  private end(): P3 | null {
    const a = this.anchor!, p = this.player, [dx, dy, dz] = this.dir(), t = (a[1] + 0.5 - p.eyeY) / dy; if (t > 0 && t < 90) return [Math.floor(p.x + dx * t), a[1], Math.floor(p.z + dz * t)]
    const h = this.hit(); return h ? [h.x, a[1], h.z] : null
  }
  private shaped: { base: Model; turns: number; flip: boolean; m: Model } | null = null; private shown: { m: Model; at: P3 } | null = null
  private spot(): { m: Model; x: number; y: number; z: number } | null {
    const base = this.placing ?? this.clip, h = this.hit(); if (!base || !h) return null
    const turns = (this.placing ? facing(this.player.yaw) + this.pasteTurn : this.pasteTurn) & 3, last = this.shaped; let m: Model
    if (last && last.base === base && last.turns === turns && last.flip === this.pasteFlip) m = last.m; else { m = this.pasteFlip ? mirrorModel(base) : base; for (let i = 0; i < turns; i++) m = turnModel(m); this.shaped = { base, turns, flip: this.pasteFlip, m } }
    const y = (h.ny > 0 && !isPlant(h.b) ? h.y + 1 : h.ny ? h.y : h.y) + this.lift; return { m, x: h.x - (m.size[0] >> 1), y: Math.max(1, y), z: h.z - (m.size[2] >> 1) }
  }
  /** The large piece under the aim: its blocks, and the ground that must go. */
  private room(): { cells: Cell[]; at: P3; key: string } | null {
    const h = this.hit(), p = this.player, part = partOf(ui.part); if (!h || !part) return null
    let g = this.grid; if (g) g = [g[0] + Math.round((h.x - g[0]) / W) * W, g[1], g[2]]; if (g && Math.hypot(g[0] - h.x, g[2] - h.z) > 48) g = null
    if (g) g = [g[0], g[1], g[2]]; const r = roomAt(h, this.dir(), [p.x, p.eyeY, p.z], g), at: P3 = [r.at[0], r.at[1], r.at[2]]; if (isPlant(h.b) && h.ny > 0) at[1] -= g ? 0 : 1
    // Roofs go on top of the walls that are already there, on the side of the wall where the house is.
    let side = r.side
    if (part.group === 'roofs' && g) {
      const walls = (x: number, y: number, z: number) => [[0, 0], [4, 0], [0, 4], [4, 4]].filter(([i, k]) => { const v = this.world.get(x + i!, y + 2, z + k!); return v && !isPlant(v) && !isGreen(v) && this.world.edited(x + i!, y + 2, z + k!) }).length
      const [i, k] = [[0, -STEP], [STEP, 0], [0, STEP], [-STEP, 0]][side] ?? [0, 0], most = (x: number, z: number) => Math.max(walls(x, at[1], z), walls(x, at[1] - STEP, z))
      if (side >= 0 && most(at[0] + i!, at[2] + k!) > most(at[0], at[2])) { at[0] += i!; at[2] += k!; side = side + 2 & 3 }
      for (let n = 0; n < 12 && walls(at[0], at[1], at[2]) > 1; n++) at[1] += STEP
    }
    at[1] += this.lift * (g ? STEP : 1); const turns = (part.side && side >= 0 ? side : facing(p.yaw)) + this.pasteTurn & 3
    const flip = flips(part, r.along[turns]!, this.pasteFlip), cells = partCells(part, this.mat(), turns, flip).map(([x, y, z, b]) => [x + at[0], y + at[1], z + at[2], b] as const)
    return { cells, at, key: `${at},${turns},${flip},${part.id},${this.mat()}` }
  }
  /** Hills and plants inside a new room go away. What the player has built stays. */
  private digRoom(at: P3): Cell[] { const all: Cell[] = []; for (let y = 1; y < 4; y++) for (let z = 0; z < 5; z++) for (let x = 0; x < 5; x++) all.push([at[0] + x, at[1] + y, at[2] + z, 0]); return this.both(all).filter(([x, y, z]) => { const b = this.world.get(x, y, z); return b && !isWater(b) && !this.world.edited(x, y, z) }) }
  private both(c: readonly Cell[]) { return twin(c, this.sym) }
  /** Does the main or second action where the player looks. */
  act(kind: 'place' | 'remove', repeat = false) {
    if (!repeat) this.stroke = false
    if (this.placing) { if (!repeat) this.startKit(); return }
    if (kind === 'place') { const c = this.piece(); if (c) { if (this.history.apply([c], repeat && this.stroke)) { this.sound.place(); this.stroke = true } this.watchBuilding(); return } if (repeat && this.building) return; if (touch && ui.lesson === 3) { this.note('tapPiece'); return } }
    if (ui.tool === 'paste') { if (repeat) return; if (kind === 'remove') { this.tool('block'); return } const s = this.spot(); if (!s) this.note('tooFar'); else { const cells = this.both(moved(s.m, s.x, s.y, s.z)); if (cells.some(([x, , z]) => !this.world.loaded(x, z))) { this.note('far'); return } const n = this.history.apply(cells); this.note(touch ? 'pastedT' : 'pasted', { n }); this.sound.place() } return }
    if (ui.tool === 'part') {
      if (repeat) return; const r = this.room(); if (!r) { this.note('tooFar'); return }
      const cells = this.both(r.cells); if (cells.some(([x, , z]) => !this.world.loaded(x, z))) { this.note('far'); return }
      if (kind === 'remove') { if (this.history.apply(emptied(this.world, cells.filter(([x, y, z, b]) => b && this.world.get(x, y, z) === b).map(c => [c[0], c[1], c[2]] as const)))) this.sound.remove(1); return }
      this.grid = r.at; this.ghostKey = ''; if (this.history.apply([...(ui.part === 'floor' ? this.digRoom(r.at) : []), ...cells])) this.sound.place(cells.find(c => c[3])![3]); return
    }
    const h = kind === 'remove' && this.mat() === WATER && ui.tool === 'block' ? this.wetHit() : this.hit()
    if (ui.tool === 'block') {
      if (!h) { if (!repeat) this.note('tooFar'); return }
      if (kind === 'remove') { if (this.history.apply(isWater(h.b) ? this.both([[h.x, h.y, h.z, 0]]) : emptied(this.world, this.both([[h.x, h.y, h.z, 0]]).map(c => [c[0], c[1], c[2]] as const)))) this.sound.remove(h.b); return }
      if (this.mat() === WATER) { const n = placeAt(h, WATER, 0, 0, 0), c = poured(this.world, n.x, n.y, n.z); if (this.history.apply(c)) this.sound.splash(); return }
      const n = this.newBlock(h), solidShape = !isPlant(n.b); if (solidShape && this.player.touches(n.x, n.y, n.z) && !this.player.flying) return
      const pair = this.both([[n.x, n.y, n.z, n.b]]); if (pair.some(([x, , z]) => !this.world.loaded(x, z))) { this.note('far'); return } if (this.history.apply(pair)) this.sound.place(n.b); return
    }
    if (repeat) return
    if (!this.anchor) { if (!h) { this.note('tooFar'); return } const n = this.newBlock(h); this.anchor = kind === 'place' && ui.tool !== 'copy' ? [n.x, n.y, n.z] : [h.x, h.y, h.z]; this.anchorKind = kind; ui.anchor = true; this.lift = ui.height = ui.tool === 'wall' || ui.tool === 'room' || ui.tool === 'box' ? 3 : ui.tool === 'copy' ? 5 : 0; this.sound.tick(); return }
    if (kind !== this.anchorKind && ui.tool !== 'copy') { this.cancel(); return }
    const e = this.end(), a = this.anchor; if (!e) return
    if (ui.tool === 'copy') { const m = copyOf(this.world, a, [e[0], Math.max(1, a[1] + this.lift), e[2]]), n = allCells(m).length; this.cancel(); if (!n) { this.note('nothing'); return } this.clip = m; ui.hasClip = true; this.note(ui.locked ? 'copiedKit' : 'copied', { n }); ui.tool = 'paste'; this.sound.tick(); return }
    const cells = cellsOf(ui.tool, a, e, this.lift); if (!cells.length) { this.note('tooBig'); return } if (this.both(cells.map(c => [...c, 0] as const)).some(([x, , z]) => !this.world.loaded(x, z))) { this.note('far'); return }
    const b = this.newBlock({ x: a[0], y: a[1], z: a[2], b: 1, t: 0, nx: 0, ny: 1, nz: 0, fy: 0 }).b, n = this.history.apply(kind === 'place' ? this.both(cells.map(c => [...c, b] as const)) : emptied(this.world, this.both(cells.map(c => [...c, 0] as const)).map(c => [c[0], c[1], c[2]] as const))); this.cancel(); this.note('placed', { n }); if (kind === 'place') this.sound.place(b); else this.sound.remove(1)
  }
  private startKit() {
    const s = this.spot(), k = this.placing!; if (!s) { this.note('tooFar'); return }
    const b = new Building(k, { kit: k.id, x: s.x, y: s.y, z: s.z, turns: facing(this.player.yaw) + this.pasteTurn & 3, mirror: this.pasteFlip }); if ([...b.columns()].some(([x, z]) => !this.world.loaded(x, z))) { this.note('far'); return }
    this.cancel(); ui.tool = 'block'; this.history.apply([...b.clearing(this.world), ...this.turf(b)]); this.begin(b); this.sound.tick(); if (ui.lesson === 2) ui.lesson = 3; void this.save()
  }
  /** Where a slope was cut away, the bare soil gets its green cover again. */
  private turf(b: Building): Cell[] {
    const out: Cell[] = [], y = b.site.y - 1; for (const [x, z] of b.columns()) { const v = this.world.get(x, y, z); if ((v === M.soil || v === M.laterite) && this.world.get(x, y + 1, z)) { this.earth.column(x, z, this.col); if (this.col.top !== M.rock) out.push([x, y, z, this.col.snow ? M.snow! : this.col.top]) } } return out
  }
  /** See-through blocks for the current tool. Drawn again only when something changed. */
  private ghosts() {
    if (ui.photo) { if (this.ghostKey !== 'photo') { this.ghostKey = 'photo'; this.shown = null; this.view.showGhost([]) } this.view.aim(null); return }
    const h = ui.playing && !ui.panel ? this.hit() : null, v = this.view; let key = '', list: (readonly [number, number, number, number, boolean?])[] = [], aim: { x: number; y: number; z: number } | null = null
    if (this.placing || ui.tool === 'paste') { const s = this.spot(); key = s ? `m${s.x},${s.y},${s.z},${this.pasteTurn},${this.pasteFlip},${facing(this.player.yaw)}` : ''; if (s && key !== this.ghostKey) {
      // The picture is built once and then moves with the aim. A very large one shows only its edges.
      if (this.shown?.m === s.m && !this.sym && this.ghostKey) { const o = this.shown.at; v.moveGhost(s.x - o[0], s.y - o[1], s.z - o[2]); this.ghostKey = key; v.aim(null); return }
      const all = allCells(s.m); if (all.length > 12000) { const [w, t, d] = s.m.size, c = M.clothred!; for (let y = 0; y < t; y++) for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) if (+(x % (w - 1 || 1) === 0) + +(y % (t - 1 || 1) === 0) + +(z % (d - 1 || 1) === 0) > 1) list.push([x + s.x, y + s.y, z + s.z, c]); else x = x < w - 1 && x > 0 ? w - 2 : x } else list = this.both(moved(s.m, s.x, s.y, s.z))
      this.ghostKey = key; v.showGhost(list); this.shown = this.sym ? null : { m: s.m, at: [s.x, s.y, s.z] }; v.aim(null); return
    } }
    else if (ui.tool === 'part') { const r = this.room(); key = r ? `p${r.key}` : ''; if (r && key !== this.ghostKey) list = this.both(r.cells).filter(c => c[3]) }
    else if (this.anchor) { const e = this.end(), b = this.anchorKind === 'remove' || ui.tool === 'copy' ? M.clothred! : this.mat(); key = e ? `t${e},${this.lift},${b}` : ''; if (e && key !== this.ghostKey) { let c = cellsOf(ui.tool === 'copy' || (ui.tool === 'box') ? 'room' : ui.tool, this.anchor, e, this.lift); if (c.length > 9000) c = c.filter(([x, y, z]) => (x + y + z) % 5 === 0); list = this.both(c.map(([x, y, z]) => [x, y, z, b] as const)).map(([x, y, z]) => [x, y, z, b, this.anchorKind === 'remove' || ui.tool === 'copy'] as const) } }
    else if (this.building && !this.building.done) { const c = this.piece(); key = `b${this.building.step},${this.building.left.length},${c}`; if (key !== this.ghostKey) list = this.building.left.map(q => [q[0], q[1], q[2], q[3], q === c] as const); aim = c ? { x: c[0], y: c[1], z: c[2] } : h }
    else { aim = h; key = 'n' }
    if (key !== this.ghostKey) { this.ghostKey = key; this.shown = null; v.showGhost(list) } v.aim(aim)
  }

  // --- Input ---
  private listen() {
    const c = this.canvas, k = this.keys
    addEventListener('blur', () => this.release()); document.addEventListener('visibilitychange', () => { if (document.hidden) void this.save(true) }); addEventListener('pagehide', () => void this.save(true))
    document.addEventListener('pointerlockchange', () => { ui.locked = document.pointerLockElement === c; this.button = 0; k.clear(); if (ui.locked) { this.wasLocked = true; this.refused = 0; this.cursor = null } }); document.addEventListener('pointerlockerror', () => this.noLock())
    c.addEventListener('contextmenu', e => e.preventDefault())
    addEventListener('wheel', e => { if (this.closed || !ui.playing) return; if (ui.photo) { this.zoom(ui.zoom * (e.deltaY < 0 ? 0.92 : 1.08)); return } this.wheel(e.deltaY < 0 ? 1 : -1) }, { passive: true })
    let down: { x: number; y: number; moved: boolean; b: number } | null = null
    if (!touch) {
      c.addEventListener('mousedown', e => {
        if (this.closed || !ui.playing) return; e.preventDefault(); this.sound.wake()
        if (ui.photo) { down = { x: e.clientX, y: e.clientY, moved: true, b: 0 }; return }
        if (ui.locked) { if (e.button === 1) { this.pick(); return } this.button = e.button === 2 ? 2 : 1; this.buttonAt = performance.now(); this.wait = 0.28; this.act(e.button === 2 ? 'place' : 'remove') }
        else if (ui.noLock) { this.cursor = [e.clientX, e.clientY]; down = { x: e.clientX, y: e.clientY, moved: false, b: e.button } } else this.lock()
      })
      addEventListener('mousemove', e => {
        if (ui.locked) { this.look(e.movementX, e.movementY); return } if (!ui.noLock && !ui.photo) return; this.cursor = [e.clientX, e.clientY]
        if (down) { if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) down.moved = true; if (down.moved) this.look(-e.movementX * 1.6, -e.movementY * 1.6) }
      })
      addEventListener('mouseup', () => { this.button = 0; if (down && !down.moved) { if (down.b === 1) this.pick(); else this.act(down.b === 2 ? 'place' : 'remove') } down = null })
    } else this.touches()
    addEventListener('keydown', e => {
      const code = e.code, on = (e.target as HTMLElement).closest?.('input, button, a, summary') as HTMLInputElement | null, writes = on?.tagName === 'INPUT' && !['range', 'checkbox'].includes(on.type)
      if (code === 'Escape' && ui.playing && !(writes && on!.type === 'search')) { if (ui.share) ui.share = null; else if (ui.asking) ui.asking = ''; else if (ui.photo) this.photoMode(); else if (ui.panel) this.show(ui.panel); else this.cancel(); return }
      if (writes || (on?.type === 'range' && code.startsWith('Arrow')) || (on && on.type !== 'range' && (code === 'Enter' || code === 'Space'))) return
      if (e.ctrlKey || e.metaKey) { if (this.closed || ui.photo || !ui.playing) return; if (code === 'KeyZ') { e.preventDefault(); if (e.shiftKey) this.redo(); else this.undo() } if (code === 'KeyY') { e.preventDefault(); this.redo() } return }
      if (!ui.playing) return
      if (ui.share || ui.asking) return
      if (code === 'KeyM' || code === 'KeyT' || code === 'KeyU' || code === 'KeyH') { if (ui.photo) return; this.show(({ KeyM: 'map', KeyT: 'materials', KeyU: 'kits', KeyH: 'help' } as const)[code]); return }
      if (ui.panel) return; k.add(code)
      if (code === 'Space' || code.startsWith('Arrow') || code === 'Tab') e.preventDefault(); if (e.repeat) return
      if (ui.photo) { if (code === 'KeyP') this.photoMode(); if (code === 'Enter') void this.takePhoto(); return }
      if (/^Digit[1-9]$/.test(code)) { ui.slot = Number(code[5]) - 1; this.ghostKey = '' }
      const go: Record<string, () => void> = { KeyF: () => this.fly(), KeyR: () => this.turn(), KeyN: () => this.mirror(), KeyX: () => this.shape(e.shiftKey ? -1 : 1), KeyG: () => this.pick(), KeyZ: () => this.undo(), KeyY: () => this.redo(), KeyB: () => this.tool('block'), KeyL: () => this.tool('line'), KeyJ: () => this.tool('floor'), KeyK: () => this.tool('wall'), KeyO: () => this.tool('room'), KeyI: () => this.tool('box'), KeyC: () => this.tool('copy'), KeyV: () => this.tool('paste'), Tab: () => this.show('parts'), Digit0: () => this.mirrorMode(), KeyP: () => this.photoMode(), Enter: () => this.fillStep(), NumpadEnter: () => this.fillStep(), PageUp: () => this.wheel(1), PageDown: () => this.wheel(-1) }; go[code]?.()
    })
    addEventListener('keyup', e => k.delete(e.code))
    // A button that was clicked gives the keyboard back, or Space would press it again.
    addEventListener('click', e => { const b = (e.target as HTMLElement).closest?.('button, input[type=range], input[type=checkbox]') as HTMLElement | null; if (e.detail && b && !this.closed) b.blur() })
  }
  look(dx: number, dy: number) { const p = this.player, s = 0.0023 * ui.set.mouse; p.yaw -= dx * s; p.pitch = Math.max(-1.55, Math.min(1.55, p.pitch - dy * s)); this.looked += Math.abs(dx) + Math.abs(dy) }
  private touches() {
    const c = this.canvas; let id = -1, x = 0, y = 0, sx = 0, sy = 0, moved = false, timer = 0, pinch: [number, number, number, number] | null = null
    c.addEventListener('pointerdown', e => { if (this.closed || !ui.playing) return; this.sound.wake(); if (id >= 0) { if (ui.photo) pinch = [e.clientX, e.clientY, 0, e.pointerId]; return } id = e.pointerId; x = sx = e.clientX; y = sy = e.clientY; moved = false; clearTimeout(timer); timer = window.setTimeout(() => { if (id >= 0 && !moved && !ui.photo && !ui.set.aim) { this.cursor = [x, y]; this.act('remove'); moved = true; navigator.vibrate?.(15) } }, 420) })
    addEventListener('pointermove', e => { if (pinch && (e.pointerId === id || e.pointerId === pinch[3])) { if (e.pointerId === id) { x = e.clientX; y = e.clientY } else { pinch[0] = e.clientX; pinch[1] = e.clientY } const d = Math.hypot(x - pinch[0], y - pinch[1]); if (pinch[2]) this.zoom(ui.zoom * pinch[2] / d); pinch[2] = d; moved = true; return } if (e.pointerId !== id) return; if (Math.hypot(e.clientX - sx, e.clientY - sy) > 9) moved = true; if (moved) this.look((e.clientX - x) * -2.2, (e.clientY - y) * -2.2); this.cursor = ui.set.aim ? null : [e.clientX, e.clientY]; x = e.clientX; y = e.clientY })
    const up = (e: PointerEvent) => { if (pinch) { pinch = null; id = -1; clearTimeout(timer); return } if (e.pointerId !== id) return; id = -1; clearTimeout(timer); if (!moved && e.type === 'pointerup' && !ui.photo && !ui.set.aim) { this.cursor = [e.clientX, e.clientY]; this.act('place') } }; addEventListener('pointerup', up); addEventListener('pointercancel', up)
  }

  // --- Every frame ---
  private readonly loop = () => { requestAnimationFrame(this.loop); this.tick() }
  tick(now = performance.now()) {
    const dt = Math.min(0.25, (now - this.last) / 1000); this.last = now; if (!ui.playing || ui.panel === 'map') return
    this.frames.push(dt * 1000); if (this.frames.length > 300) this.frames.shift()
    const p = this.player, k = this.keys, on = (...c: string[]) => c.some(v => k.has(v)) ? 1 : 0, x0 = p.x, y0 = p.y, z0 = p.z, ready = this.stream.ready
    if (ui.ready < 1) ui.ready = ready > 0.6 ? 1 : ready
    if (!ui.panel) p.update(this.world, { ahead: on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown') - this.stick.y, side: on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft') + this.stick.x, up: on('Space', 'KeyE') - on('KeyQ') + this.stick.up, run: on('ShiftLeft', 'ShiftRight') > 0 || Math.hypot(this.stick.x, this.stick.y) > 0.96 }, dt)
    ui.flying = p.flying; this.walked += Math.hypot(p.x - x0, p.z - z0, p.y - y0)
    if (this.button && !this.closed && (this.wait -= dt) < 0 && now - this.buttonAt > 260) { this.wait = 0.11; this.act(this.button === 2 ? 'place' : 'remove', true) }
    if (ui.lesson >= 0) ui.learned = ui.lesson === 0 ? Math.min(1, this.looked / 260) : ui.lesson === 1 ? Math.min(1, this.walked / 9) : 0
    if (ui.lesson === 0 && this.looked > 260) { ui.lesson = 1; this.walked = 0 } if (ui.lesson === 1 && this.walked > 9) ui.lesson = 2
    // The house stays in the hand until it stands, also after Escape or another tool.
    if (ui.lesson === 2 && !this.placing && !ui.panel) { this.cancel(); ui.tool = 'block'; this.placing = this.kit('house')!; ui.kitting = true }
    if (ui.set.timeRuns) { const was = Math.floor(this.hours / 24); this.hours += dt / 60; if (Math.floor(this.hours / 24) > was) this.days += 1 }
    if (ui.set.yearRuns && ui.set.seasons) this.days += dt * 365 / 720
    if (this.days >= 1) { const n = Math.floor(this.days); this.days -= n; ui.day = (ui.day - 1 + n) % 365 + 1 }
    this.view.year(ui.set.seasons ? ui.day + this.days : null)
    this.stream.update(p.x, p.z); this.ghosts()
    this.draw(dt); this.moveLabels()
    if (now > this.slowAt) { this.slowAt = now + 500; this.slow(now) }
    if (now > this.saveAt) { this.saveAt = now + 2000; if (this.unsaved.size || this.whole || now % 10000 < 2000) void this.save() }
  }
  private draw(dt: number) { const p = this.player, eye = { x: p.x, y: p.eyeY, z: p.z, yaw: p.yaw, pitch: p.pitch }, under = isWater(this.world.get(Math.floor(p.x), Math.floor(eye.y + 0.1), Math.floor(p.z))); this.view.frame(eye, dt, sunAt(p.x, p.z, this.hours % 24, ui.day), this.sky, under) }
  /** Buttons of the touch screen with the aim in the middle. */
  aimMode() { ui.set.aim = !ui.set.aim; this.cursor = null; this.ghostKey = '' }
  private slow(now: number) {
    const p = this.player, i = ui.info, s = this.stream, f = [...this.frames].sort((a, b) => a - b), la = latOf(p.z), lo = lonOf(p.x), h = localHour(p.x, this.hours)
    this.watchBuilding(); const b = this.building; ui.far = !!b && Math.hypot(b.site.x - p.x, b.site.z - p.z) > 160; if (this.sym) { let d = (this.sym.axis === 'x' ? p.x : p.z) - this.sym.at / 2; if (this.sym.axis === 'x') d -= Math.round(d / W) * W; if (Math.abs(d) > 90) { this.unmirror(); this.note('twinFar') } } ui.canUndo = this.history.canUndo; ui.canRedo = this.history.canRedo
    this.earth.column(Math.floor(p.x), Math.floor(p.z), this.col); const w = ui.set.weather && ui.lesson < 0 ? weatherAt(this.col, p.x, p.z, this.hours, ui.day) : { cover: 0.2, rain: 0, snow: 0, dust: 0 }; for (const k of ['cover', 'rain', 'snow', 'dust'] as const) this.sky[k] += (w[k] - this.sky[k]) * 0.12
    this.dates(); ui.hour = h; ui.time = `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor(h % 1 * 60)).padStart(2, '0')}`
    const n = this.places.near(p.x, p.z, this.col.coast < 0.5 ? 'cs' : 'c', 1, 2500)[0], num = (v: number) => Math.abs(v).toFixed(1).replace('.', ui.set.lang === 'pt' ? ',' : '.'); ui.place = n ? n.p[ui.set.lang === 'pt' ? 1 : 2] + (n.p[0] === 'c' && n.km > 12 ? ` (${Math.round(n.km)} km)` : '') : ''
    ui.where = `${num(la)}° ${la < 0 ? 'S' : 'N'}, ${num(lo)}° ${lo < 0 ? (ui.set.lang === 'pt' ? 'O' : 'W') : (ui.set.lang === 'pt' ? 'L' : 'E')}`
    i.frame = avg(f); i.slow = f[Math.floor(f.length * 0.99)] ?? 0; i.gen = avg(s.times.gen); i.mesh = avg(s.times.mesh); i.edit = avg(s.times.edit); i.mem = ((performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? 0) / 1048576; i.tri = this.view.info.triangles; i.draws = this.view.info.draws; i.chunks = this.world.chunks.size; i.queue = s.pending; let c = 0; for (const e of this.world.edits.values()) c += e.size; i.saved = c
    if (ui.note && now - ui.noteAt > 3600) ui.note = ''
    this.nameLabels()
  }
  private labelKey = ''
  private nameLabels() {
    const root = this.labelRoot; if (!root) return
    const p = this.player, list = ui.set.labels ? this.places.near(p.x, p.z, 'cmil', 14, 1100) : [], key = ui.set.lang + list.map(l => l.p[2]).join(); if (key === this.labelKey) return
    this.labelKey = key; root.replaceChildren(); this.labels = list.map(({ p: q }) => { const el = document.createElement('span'); el.className = `label k-${q[0]}`; el.textContent = q[ui.set.lang === 'pt' ? 1 : 2]; root.append(el); const x = xOf(q[4]), z = zOf(q[3]); return { el, x, y: this.ground(x, z) + 14, z } })
  }
  private moveLabels() {
    const c = this.view.camera, p = this.player, m = c.matrixWorldInverse.elements, f = 1 / Math.tan(c.fov * Math.PI / 360)
    const used: [number, number][] = []
    for (const l of this.labels) {
      let dx = l.x - p.x; dx -= Math.round(dx / 16384) * 16384; const dy = l.y - p.eyeY, dz = l.z - p.z, X = m[0]! * dx + m[4]! * dy + m[8]! * dz, Y = m[1]! * dx + m[5]! * dy + m[9]! * dz, Z = m[2]! * dx + m[6]! * dy + m[10]! * dz, d = Math.hypot(dx, dz), sx = (X / -Z * f / c.aspect * 0.5 + 0.5) * innerWidth, sy = (0.5 - Y / -Z * f * 0.5) * innerHeight, show = Z < -1 && d < 460 && !ui.panel && !ui.photo && !used.some(u => Math.abs(u[0] - sx) < 110 && Math.abs(u[1] - sy) < 24)
      l.el.style.display = show ? '' : 'none'; if (show) { used.push([sx, sy]); l.el.style.transform = `translate(-50%,-100%) translate(${sx}px,${sy}px)`; l.el.style.opacity = String(Math.min(1, (460 - d) / 120) * Math.min(1, d / 30)) }
    }
  }
  private days = 0
  setSeason(s: SeasonName) { ui.set.seasons = true; ui.day = dayOf(s, latOf(this.player.z)); this.days = 0; this.dates() }
  dates() { ui.season = seasonAt(ui.day, latOf(this.player.z)); ui.date = new Intl.DateTimeFormat(ui.set.lang === 'pt' ? 'pt-BR' : 'en', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2025, 0, ui.day))) }
  setHour(h: number) { this.hours += ((h - localHour(this.player.x, this.hours) + 36) % 24) - 12; ui.hour = h }
  setQuality(q: Settings['quality']) { ui.set.quality = q; this.view.setQuality(QUALITY[q]); this.stream.clear() }
}
export { TOOLS }
