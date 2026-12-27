import * as T from 'three'
import { chunkKey, SECTIONS } from '../world/gen.ts'
import { TOP, W } from '../world/geo.ts'
import { lightOf } from '../world/blocks.ts'
import { meshSection, type Mesh, type SectionMesh } from '../world/mesh.ts'
import { noise } from '../world/noise.ts'
import type { World } from '../world/store.ts'
import { MH, MW, REACT } from '../world/season.ts'
import type { Vec } from '../world/sun.ts'
import { FAR, type FarTile, type Stream } from './stream.ts'
import { BLOCK_FRAG, BLOCK_VERT, CLOUD_FRAG, CLOUD_VERT, DEPTH_FRAG, DEPTH_VERT, GHOST_FRAG, GHOST_VERT, SKY_FRAG, SKY_VERT, WATER_FRAG } from './shaders.ts'
import { Rain } from './rain.ts'

export type Quality = { radius: number; far: number; shadow: number; scale: number }
export const QUALITY: Record<'low' | 'medium' | 'high', Quality> = { low: { radius: 5, far: 1500, shadow: 0, scale: 1 }, medium: { radius: 8, far: 2600, shadow: 2048, scale: 1 }, high: { radius: 11, far: 3600, shadow: 4096, scale: 1.5 } }
export type Eye = { x: number; y: number; z: number; yaw: number; pitch: number }
export type Weather = { cover: number; rain: number; snow: number; dust: number }
const mix = (a: number, b: number, t: number) => a + (b - a) * t, step = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t) }
const lerp3 = (a: number[], b: number[], t: number) => a.map((v, i) => mix(v, b[i]!, t))

export class View {
  readonly gl: T.WebGLRenderer; readonly camera = new T.PerspectiveCamera(72, 1, 0.2, 6000)
  private readonly near = new T.Scene(); private readonly farScene = new T.Scene(); private readonly wet = new T.Scene(); private readonly sky = new T.Scene(); private readonly over = new T.Scene()
  private readonly index: T.BufferAttribute; private readonly parts = new Map<number, { solid: (T.Mesh | null)[]; wet: (T.Mesh | null)[]; ready: boolean }>(); private readonly tiles = new Map<string, { t: FarTile; solid: T.Mesh | null; wet: T.Mesh | null }>()
  private readonly U: Record<string, T.IUniform>; private readonly mats: { solid: T.ShaderMaterial; wet: T.ShaderMaterial; far: T.ShaderMaterial[]; farWet: T.ShaderMaterial[]; depth: T.ShaderMaterial }
  private shadow: T.WebGLRenderTarget | null = null; private readonly shadowCam = new T.OrthographicCamera(-96, 96, 96, -96, 1, 900)
  private readonly mask = new Uint8Array(64 * 64); private readonly maskTex = new T.DataTexture(this.mask, 64, 64, T.RedFormat); private maskOld = true; private maskAt = ''
  private readonly clouds: T.Mesh; private cloudLevel = -1; private readonly cloudGeo = new Map<number, T.InstancedBufferGeometry>()
  private readonly box: T.LineSegments; private readonly ghost: T.Mesh[] = []; private readonly ghostMat: T.ShaderMaterial; private readonly ghostHere: T.ShaderMaterial
  readonly rain: Rain; quality: Quality = QUALITY.medium; private lampsAt = 0; private lampList: number[][] = []; time = 0; light = 1
  readonly info = { draws: 0, triangles: 0 }

  constructor(readonly canvas: HTMLCanvasElement, readonly world: World, readonly stream: Stream, blocks: T.DataArrayTexture) {
    this.gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); this.gl.autoClear = false; this.gl.info.autoReset = false; this.gl.outputColorSpace = T.LinearSRGBColorSpace; this.gl.sortObjects = true
    const quads = 60000, idx = new Uint32Array(quads * 6); for (let i = 0; i < quads; i++) idx.set([0, 1, 2, 0, 2, 3].map(v => v + i * 4), i * 6)
    this.index = new T.BufferAttribute(idx, 1)
    this.maskTex.wrapS = this.maskTex.wrapT = T.RepeatWrapping; this.maskTex.minFilter = this.maskTex.magFilter = T.NearestFilter; this.maskTex.unpackAlignment = 1
    const v3 = () => ({ value: new T.Vector3() })
    this.U = { uTime: { value: 0 }, uCurve: { value: 0 }, uNight: { value: 0 }, uWater: { value: 0 }, uRain: { value: 0 }, uSun: v3(), uLight: v3(), uMoon: v3(), uSunCol: v3(), uZenith: v3(), uHorizon: v3(), uGlow: v3(), uSky: v3(), uGround: v3(), uHaze: { value: new T.Vector2(0.0004, 2600) }, uShadowMat: { value: new T.Matrix4() }, uEye: v3(), tShadow: { value: null }, uShadowSize: { value: 2048 }, uLamps: { value: 0 }, uLamp: { value: Array.from({ length: 16 }, () => new T.Vector4()) }, tBlocks: { value: blocks }, tMask: { value: this.maskTex }, uCentre: { value: new T.Vector2() }, uCover: { value: 0 }, uStars: { value: new T.Matrix3() }, uShift: v3(), uFade: { value: 1700 }, tSeason: { value: null }, uYear: { value: new T.Vector2() }, uReact: { value: Float32Array.from({ length: 96 }, (_, i) => REACT[i] ?? 0) } }
    const make = (v: string, f: string, more: T.ShaderMaterialParameters = {}, extra: Record<string, T.IUniform> = {}) => new T.ShaderMaterial({ glslVersion: T.GLSL3, vertexShader: v, fragmentShader: f, uniforms: { ...this.U, ...extra }, ...more })
    const level = (n: number) => ({ uLevel: { value: n } })
    this.mats = {
      solid: make(BLOCK_VERT, BLOCK_FRAG), wet: make(BLOCK_VERT, WATER_FRAG, { transparent: true }), depth: make(DEPTH_VERT, DEPTH_FRAG, { side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 3 }),
      far: [0.9, 0.4].map(l => make(BLOCK_VERT, BLOCK_FRAG, { defines: { FAR: 1 } }, level(l))), farWet: [0.9, 0.4].map(l => make(BLOCK_VERT, WATER_FRAG, { defines: { FAR: 1 }, transparent: true }, level(l))),
    }
    const dome = new T.Mesh(new T.SphereGeometry(1, 24, 16), make(SKY_VERT, SKY_FRAG, { side: T.BackSide, depthWrite: false })); dome.frustumCulled = false; this.sky.add(dome)
    this.clouds = new T.Mesh(new T.BufferGeometry(), make(CLOUD_VERT, CLOUD_FRAG, { transparent: true })); this.clouds.frustumCulled = false; this.clouds.renderOrder = 5; this.wet.add(this.clouds)
    this.rain = new Rain(this.U); this.over.add(this.rain.mesh)
    this.box = new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(1.004, 1.004, 1.004)), new T.LineBasicMaterial({ color: 0x14323f, transparent: true, opacity: 0.85 })); this.box.visible = false; this.over.add(this.box)
    const tint = (c: number, a: number) => make(GHOST_VERT, GHOST_FRAG, { transparent: true, depthWrite: false }, { uTint: { value: new T.Color(c) }, uAlpha: { value: a } })
    this.ghostMat = tint(0xffa6d6, 0.42); this.ghostHere = tint(0xff2f9f, 0.75)
    stream.onMesh = (ux, cz, s, m) => this.put(ux, cz, s, m); stream.onDrop = k => this.dropChunk(k); stream.onFar = (k, t, m) => this.putFar(k, t, m)
  }
  /** The climate of the whole Earth, for the colours of the seasons. */
  setClimate(map: Uint8Array<ArrayBuffer>) { const x = new T.DataTexture(map, MW, MH, T.RGBAFormat); x.wrapS = T.RepeatWrapping; x.minFilter = x.magFilter = T.LinearFilter; x.needsUpdate = true; this.U.tSeason!.value = x }
  /** The day of the year, or null when the seasons are turned off. */
  year(day: number | null) { const a = ((day ?? 0) - 15) / 365 * 2 * Math.PI; (this.U.uYear!.value as T.Vector2).set(day === null ? 9 : Math.cos(a), day === null ? 9 : -Math.sin(a)) }
  setQuality(q: Quality) {
    this.quality = q; this.stream.radius = q.radius; this.stream.farRange = [Math.min(768, q.far), q.far]; this.shadow?.dispose(); this.shadow = null
    if (q.shadow) { const d = new T.DepthTexture(q.shadow, q.shadow, T.UnsignedIntType); d.compareFunction = T.LessEqualCompare; d.minFilter = d.magFilter = T.LinearFilter; this.shadow = new T.WebGLRenderTarget(q.shadow, q.shadow, { depthTexture: d, stencilBuffer: false }) }
    this.U.uShadowSize!.value = q.shadow || 1; this.resize()
  }
  /** Angle of view for photos, or null for the normal one. */
  private lens: number | null = null
  zoom(v: number | null) { this.lens = v; this.resize() }
  /** Draws one large picture without the marks of the tools. */
  photo(draw: () => void): Promise<Blob | null> {
    const w = innerWidth, h = innerHeight, k = Math.max(1, Math.min(4, 2400 / Math.max(w, h))), was = [this.over.visible, this.gl.getPixelRatio()] as const
    this.gl.setPixelRatio(k); this.gl.setSize(w, h, false); this.box.visible = false; draw(); const out = new Promise<Blob | null>(ok => this.canvas.toBlob(ok, 'image/png')); this.gl.setPixelRatio(was[1]); this.gl.setSize(w, h, false); return out
  }
  resize() { const w = innerWidth, h = innerHeight; this.gl.setPixelRatio(Math.min(devicePixelRatio, this.quality.scale)); this.gl.setSize(w, h, false); this.camera.aspect = w / h; this.camera.fov = this.lens ?? (w < h ? 84 : 72); this.camera.updateProjectionMatrix() }

  // --- Pieces of the world ---
  private geometry(m: Mesh, size: number, y0: number, y1: number, grow: number): T.BufferGeometry {
    const g = new T.BufferGeometry(); g.setAttribute('aPos', new T.BufferAttribute(m.a, 4)); g.setAttribute('aInfo', new T.BufferAttribute(m.b, 4)); g.setIndex(this.index); g.setDrawRange(0, m.quads * 6)
    g.boundingSphere = new T.Sphere(new T.Vector3(size / 2, (y0 + y1) / 2, size / 2), Math.hypot(size / 2, size / 2, (y1 - y0) / 2) + grow); return g
  }
  private mesh(m: Mesh, mat: T.Material, x: number, y: number, z: number, size: number, y0: number, y1: number, grow = 1): T.Mesh { const o = new T.Mesh(this.geometry(m, size, y0, y1, grow), mat); o.position.set(x, y, z); o.updateMatrix(); o.matrixAutoUpdate = false; return o }
  private kill(o: T.Mesh | null | undefined) { if (!o) return; o.removeFromParent(); o.geometry.setIndex(null); o.geometry.dispose() }
  private put(ux: number, cz: number, s: number, m: SectionMesh) {
    const key = chunkKey(((ux % 512) + 512) % 512, cz); let p = this.parts.get(key); if (!p) this.parts.set(key, p = { solid: Array(SECTIONS).fill(null), wet: Array(SECTIONS).fill(null), ready: false })
    if (s < 0) { p.ready = true; this.maskOld = true; return }
    this.kill(p.solid[s]); this.kill(p.wet[s]); p.solid[s] = p.wet[s] = null
    if (m.solid) this.near.add(p.solid[s] = this.mesh(m.solid, this.mats.solid, ux * 32, s * 32, cz * 32, 32, 0, 32))
    if (m.water) this.wet.add(p.wet[s] = this.mesh(m.water, this.mats.wet, ux * 32, s * 32, cz * 32, 32, 0, 32))
  }
  private dropChunk(key: number) { const p = this.parts.get(key); if (!p) return; p.solid.forEach(o => this.kill(o)); p.wet.forEach(o => this.kill(o)); this.parts.delete(key); this.maskOld = true }
  private putFar(key: string, t: FarTile, m: SectionMesh | null) {
    this.maskOld = true; const old = this.tiles.get(key); if (old) { this.kill(old.solid); this.kill(old.wet); this.tiles.delete(key) }
    if (!m) return
    const size = FAR[t.level]!.size, x = t.tx * size, z = t.tz * size, e: { t: FarTile; solid: T.Mesh | null; wet: T.Mesh | null } = { t, solid: null, wet: null }; this.tiles.set(key, e)
    if (m.solid) this.farScene.add(e.solid = this.mesh(m.solid, this.mats.far[t.level]!, x, 0, z, size, 20, 200, 60))
    if (m.water) { this.wet.add(e.wet = this.mesh(m.water, this.mats.farWet[t.level]!, x, 0, z, size, 40, 200, 60)); e.wet.renderOrder = -2 + (1 - t.level) }
  }
  /** Tells the far land where finer land is already drawn. */
  private updateMask() {
    const { uc, uz } = this.stream, at = `${uc},${uz}`; if (!this.maskOld && at === this.maskAt) return
    this.maskOld = false; this.maskAt = at; this.mask.fill(0)
    const put = (x: number, z: number, v: number) => { if (Math.abs(x - uc) < 32 && Math.abs(z - uz) < 32) { const i = (x & 63) + (z & 63) * 64; if (this.mask[i]! < v) this.mask[i] = v } }
    for (const { t } of this.tiles.values()) if (t.level === 0) for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) put(t.tx * 4 + i, t.tz * 4 + j, 128)
    for (const [k, p] of this.parts) if (p.ready) { const n = this.stream.near.get(k); if (n) put(n.ux, n.cz, 255) }
    for (const { t, solid, wet } of this.tiles.values()) {
      const n = FAR[t.level]!.size / 32, least = t.level ? 128 : 255; let open = false
      for (let j = 0; j < n && !open; j++) for (let i = 0; i < n; i++) { const x = t.tx * n + i, z = t.tz * n + j; if (Math.abs(x - uc) >= 31 || Math.abs(z - uz) >= 31 || this.mask[(x & 63) + (z & 63) * 64]! < least) { open = true; break } }
      if (solid) solid.visible = open; if (wet) wet.visible = open
    }
    this.maskTex.needsUpdate = true; (this.U.uCentre!.value as T.Vector2).set(uc + 0.5, uz + 0.5)
  }

  // --- Things over the world ---
  private glassPane: T.Mesh | null = null
  /** Shows where the mirror of the symmetric building stands. */
  mirror(s: { axis: 'x' | 'z'; at: number; x: number; y: number; z: number } | null) {
    if (this.glassPane) { this.glassPane.removeFromParent(); this.glassPane.geometry.dispose(); (this.glassPane.material as T.Material).dispose(); this.glassPane = null } if (!s) return
    const m = this.glassPane = new T.Mesh(new T.PlaneGeometry(64, 40, 16, 10), new T.MeshBasicMaterial({ color: 0xc2307f, wireframe: true, transparent: true, opacity: 0.4 })); if (s.axis === 'x') m.rotation.y = Math.PI / 2; m.position.set(s.axis === 'x' ? s.at / 2 + 0.5 : s.x, s.y + 6, s.axis === 'z' ? s.at / 2 + 0.5 : s.z); this.over.add(m)
  }
  aim(at: { x: number; y: number; z: number } | null) { this.box.visible = !!at; if (at) this.box.position.set(at.x + 0.5, at.y + 0.5, at.z + 0.5) }
  /** Shows or hides the marks of the tools, for photos. */
  marks(on: boolean) { if (this.glassPane) this.glassPane.visible = on }
  /** Moves the see-through blocks from the place where they were built. */
  moveGhost(x: number, y: number, z: number) { for (const g of this.ghost) { const o = g.userData.at as [number, number, number]; g.position.set(o[0] + x, o[1] + y, o[2] + z); g.updateMatrix() } }
  /** Shows see-through blocks. `strong` ones are the next to place. */
  showGhost(list: readonly (readonly [x: number, y: number, z: number, b: number, strong?: boolean])[]) {
    for (const g of this.ghost) this.kill(g); this.ghost.length = 0
    const P = 34, groups = new Map<string, { blocks: Uint16Array; x: number; y: number; z: number; strong: boolean }>()
    for (const [x, y, z, b, strong = false] of list) { const i = Math.floor(x / 32), j = Math.floor(y / 32), k = Math.floor(z / 32), id = `${i},${j},${k},${strong}`; let g = groups.get(id); if (!g) groups.set(id, g = { blocks: new Uint16Array(P ** 3), x: i * 32, y: j * 32, z: k * 32, strong }); g.blocks[(y - g.y + 1) * P * P + (z - g.z + 1) * P + x - g.x + 1] = b }
    const tops = new Uint8Array(P * P)
    for (const g of groups.values()) { const m = meshSection(g.blocks, tops, 0); for (const part of [m.solid, m.water]) if (part) { const o = this.mesh(part, g.strong ? this.ghostHere : this.ghostMat, g.x, g.y, g.z, 32, 0, 32); o.renderOrder = g.strong ? 9 : 8; o.userData.at = [g.x, g.y, g.z]; this.over.add(o); this.ghost.push(o) } }
  }
  private cloudShape(level: number): T.InstancedBufferGeometry {
    const old = this.cloudGeo.get(level); if (old) return old
    const n = 128, c = 14, on = new Uint8Array(n * n), at = (i: number, j: number) => on[((i + n) % n) + ((j + n) % n) * n]!, a: number[] = [], limit = [0.34, 0.12, -0.12, -0.5][level]!
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const s = (u: number, v: number, k: number, q: number) => { const m = n / k, p = u / k, r = v / k, x = Math.floor(p), y = Math.floor(r), e = p - x, f = r - y, g = (g1: number, g2: number) => noise(((g1 + m) % m) * 37.3 + 11, ((g2 + m) % m) * 53.7 + 5 + q * 900, 64, 90), o = e * e * (3 - 2 * e), w = f * f * (3 - 2 * f); return (g(x, y) * (1 - o) + g(x + 1, y) * o) * (1 - w) + (g(x, y + 1) * (1 - o) + g(x + 1, y + 1) * o) * w }; if (s(i, j, 16, 1) * 0.9 + s(i, j, 8, 2) * 0.7 + s(i, j, 4, 3) * 0.35 > limit) on[i + j * n] = 1 }
    const quad = (p: number[][], side: number) => { for (const k of [0, 1, 2, 0, 2, 3]) a.push(p[k]![0]!, p[k]![1]!, p[k]![2]!, side) }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (at(i, j)) {
      const x = i * c, z = j * c, X = x + c, Z = z + c, h = 7, d = 0
      quad([[x, h, z], [x, h, Z], [X, h, Z], [X, h, z]], 2); quad([[x, d, z], [X, d, z], [X, d, Z], [x, d, Z]], 3)
      for (const [side, p, q, x0, z0, x1, z1] of [[0, 1, 0, X, Z, X, z], [1, -1, 0, x, z, x, Z], [4, 0, 1, x, Z, X, Z], [5, 0, -1, X, z, x, z]] as const) if (!at(i + p, j + q)) quad([[x0, d, z0], [x1, d, z1], [x1, h, z1], [x0, h, z0]], side)
    }
    const g = new T.InstancedBufferGeometry(); g.setAttribute('aCloud', new T.BufferAttribute(new Int16Array(a), 4)); g.setAttribute('aCopy', new T.InstancedBufferAttribute(new Float32Array([-1, -1, 0, -1, -1, 0, 0, 0]), 2)); g.instanceCount = 4; g.setDrawRange(0, a.length / 4); this.cloudGeo.set(level, g); return g
  }

  private atmosphere(sun: Vec, w: Weather, eye: Eye, under: boolean) {
    const U = this.U, set = (k: string, v: number[]) => (U[k]!.value as T.Vector3).set(v[0]!, v[1]!, v[2]!), y = sun[1], day = step(-0.12, 0.22, y), gold = step(-0.16, 0.02, y) * (1 - step(0.06, 0.42, y)), night = 1 - step(-0.16, 0.04, y), cover = w.cover
    this.light = day
    const zen = lerp3([0.006, 0.011, 0.034], [0.085, 0.27, 0.68], day), hor = lerp3(lerp3([0.022, 0.036, 0.085], [0.56, 0.75, 0.93], day), [0.98, 0.5, 0.26], gold * 0.72), grey = lerp3([0.02, 0.026, 0.04], [0.52, 0.57, 0.62], day)
    const z2 = lerp3(lerp3(zen, [0.24, 0.16, 0.36], gold * 0.4), grey, cover * 0.75), h2 = lerp3(lerp3(hor, grey.map(v => v * 1.15), cover * 0.7), [0.86 * day, 0.68 * day, 0.44 * day], w.dust * 0.5)
    set('uZenith', z2); set('uHorizon', h2); set('uSun', sun); const moon: Vec = [-sun[0] * 0.92, -sun[1] * 0.92 + 0.12, -sun[2] * 0.92 + 0.3], ml = Math.hypot(...moon), mn = moon.map(v => v / ml); set('uMoon', mn)
    const warm = lerp3([1.0, 0.36, 0.1], [1.0, 0.92, 0.78], step(0.0, 0.42, y)), power = step(-0.03, 0.1, y) * 2.75 * (1 - cover * 0.86), lunar = step(0.05, 0.14, -y) * step(0, 0.25, mn[1]!) * 0.16 * (1 - cover * 0.8)
    if (power > 0.001) { set('uLight', y < 0.06 ? norm([sun[0], 0.06, sun[2]]) : sun); set('uSunCol', warm.map(v => v * power)) } else { set('uLight', norm([mn[0]!, Math.max(0.1, mn[1]!), mn[2]!])); set('uSunCol', [0.55 * lunar, 0.72 * lunar, 1.15 * lunar]) }
    set('uGlow', lerp3([1.0, 0.42, 0.14], [1.0, 0.9, 0.7], step(0.02, 0.4, y)).map(v => v * step(-0.2, 0.02, y) * (1 - cover * 0.85)))
    set('uSky', lerp3(z2, h2, 0.5).map((v, i) => v * mix(1.25, 0.98, day) + [0.012, 0.018, 0.036][i]! * night)); set('uGround', lerp3([0.012, 0.014, 0.024], [0.27, 0.25, 0.21], day))
    U.uNight!.value = night; U.uWater!.value = under ? 1 : 0; U.uCover!.value = cover; U.uRain!.value = w.rain
    ;(U.uHaze!.value as T.Vector2).set(mix(1 / 3300, 1 / 900, Math.max(w.rain, w.snow, w.dust * 0.7) * mix(1, 0.15, step(170, 270, eye.y))) * mix(1, 0.6, step(80, 400, eye.y)), this.quality.far)
    U.uCurve!.value = step(170, 560, eye.y) / 9000
    const a = this.time * 0.004; (U.uStars!.value as T.Matrix3).set(Math.cos(a), -Math.sin(a), 0, Math.sin(a), Math.cos(a), 0, 0, 0, 1)
  }
  private lamps(e: Eye) {
    if (this.time - this.lampsAt > 0.2 || this.time < this.lampsAt) {
      this.lampsAt = this.time; const all: number[][] = []
      for (const [k, set] of this.world.lamps) { const cx = k % 512, cz = Math.floor(k / 512); let ux = cx * 32; ux += Math.round((e.x - ux) / W) * W; if (Math.abs(ux - e.x) > 90 || Math.abs(cz * 32 - e.z) > 90) continue; for (const at of set) { const x = ux + (at & 31) + 0.5, y = (at >> 10) + 0.5, z = cz * 32 + (at >> 5 & 31) + 0.5; all.push([x, y, z, Math.hypot(x - e.x, y - e.y, z - e.z), lightOf(this.world.get(Math.floor(x), Math.floor(y), Math.floor(z)))]) } }
      this.lampList = all.sort((a, b) => a[3]! - b[3]!).slice(0, 16)
    }
    const k = mix(0.3, 1, this.U.uNight!.value as number), v = this.U.uLamp!.value as T.Vector4[]; this.lampList.forEach((l, i) => v[i]!.set(l[0]! - e.x, l[1]! - e.y, l[2]! - e.z, l[4]! * k * Math.min(1, Math.max(0, (80 - l[3]!) / 20)))); this.U.uLamps!.value = this.lampList.length
  }
  private readonly m4 = new T.Matrix4(); private readonly v = new T.Vector3()
  private drawShadow(e: Eye) {
    if (!this.shadow) return
    const c = this.shadowCam, l = this.U.uLight!.value as T.Vector3, size = this.quality.shadow, r = size > 2048 ? 128 : 88
    c.left = c.bottom = -r; c.right = c.top = r; c.near = 1; c.far = 700; c.updateProjectionMatrix(); c.up.set(0, 0, 1); c.position.copy(l).multiplyScalar(350).add(this.v.set(e.x, e.y, e.z)); c.lookAt(e.x, e.y, e.z); c.updateMatrixWorld()
    // Move in whole steps of one shadow pixel, so that edges stay still.
    const px = 2 * r / size, q = this.v.set(e.x, e.y, e.z).applyQuaternion(c.quaternion.clone().invert()), dx = Math.round(q.x / px) * px - q.x, dy = Math.round(q.y / px) * px - q.y; c.translateX(dx); c.translateY(dy); c.updateMatrixWorld()
    ;(this.U.uShadowMat!.value as T.Matrix4).copy(c.projectionMatrix).multiply(c.matrixWorldInverse).multiply(this.m4.makeTranslation(e.x, e.y, e.z))
    this.U.tShadow!.value = null; this.near.overrideMaterial = this.mats.depth; this.gl.setRenderTarget(this.shadow); this.gl.clear(); this.gl.render(this.near, c); this.gl.setRenderTarget(null); this.near.overrideMaterial = null; this.U.tShadow!.value = this.shadow.depthTexture
  }
  frame(e: Eye, dt: number, sun: Vec, weather: Weather, under: boolean) {
    this.time += dt; this.U.uTime!.value = this.time % 3600; this.gl.info.reset()
    const c = this.camera; c.position.set(e.x, e.y, e.z); c.rotation.set(e.pitch, e.yaw, 0, 'YXZ'); c.updateMatrixWorld(); (this.U.uEye!.value as T.Vector3).set(e.x, e.y, e.z)
    this.atmosphere(sun, weather, e, under); this.lamps(e); this.updateMask(); this.drawShadow(e)
    const lv = weather.cover > 0.75 ? 3 : weather.cover > 0.45 ? 2 : weather.cover > 0.18 ? 1 : 0; if (lv !== this.cloudLevel) { this.cloudLevel = lv; this.clouds.geometry = this.cloudShape(lv) }
    const P = 128 * 14, wind = this.time * 1.6, sx = (((-e.x + wind) % P) + P) % P, sz = ((-e.z % P) + P) % P; (this.U.uShift!.value as T.Vector3).set(sx, TOP - 24 - e.y, sz)
    this.rain.update(e, weather, this.world, dt)
    const g = this.gl; g.clear(); g.render(this.near, c); g.render(this.farScene, c); g.render(this.sky, c); g.render(this.wet, c); g.render(this.over, c)
    this.info.draws = g.info.render.calls; this.info.triangles = g.info.render.triangles
  }
}
const norm = (v: number[]) => { const l = Math.hypot(v[0]!, v[1]!, v[2]!); return v.map(k => k / l) }
