import * as T from 'three'
import type { Grid } from '../world/pack.ts'
import { earthPixels } from './paint.ts'
/** Paints the Earth from the same data as the blocks. */
export function paintEarth(g: Grid): HTMLCanvasElement { const p = earthPixels(g, 2), c = document.createElement('canvas'); c.width = p.w; c.height = p.h; c.getContext('2d')!.putImageData(new ImageData(p.data, p.w, p.h), 0, 0); return c }
export const onGlobe = (lat: number, lon: number, r = 1) => { const a = lat * Math.PI / 180, b = lon * Math.PI / 180; return new T.Vector3(Math.cos(a) * Math.cos(b) * r, Math.sin(a) * r, -Math.cos(a) * Math.sin(b) * r) }
export class Globe {
  private readonly gl: T.WebGLRenderer; private readonly scene = new T.Scene(); readonly camera = new T.PerspectiveCamera(32, 1, 0.01, 20); private readonly ball: T.Mesh
  lat = -12; lon = -52; dist = 4.4; private toLat = -12; private toLon = -52; private toDist = 4.4; private alive = true; private grab: { x: number; y: number; moved: boolean } | null = null; private readonly points = new Map<number, [number, number]>(); private pinch = 0; spin = true
  private readonly skin = { value: null as T.Texture | null }
  onPick: (lat: number, lon: number) => void = () => {}; onFrame: () => void = () => {}
  constructor(readonly canvas: HTMLCanvasElement, picture: HTMLCanvasElement | HTMLImageElement, private readonly shift: () => [number, number]) {
    this.gl = new T.WebGLRenderer({ canvas, antialias: true, alpha: true }); this.gl.setPixelRatio(Math.min(2, devicePixelRatio))
    const mat = new T.ShaderMaterial({ uniforms: { t: this.skin }, vertexShader: 'varying vec2 u; varying vec3 n, v; void main(){ u = uv; vec4 p = modelViewMatrix * vec4(position,1.); n = normalMatrix * normal; v = -p.xyz; gl_Position = projectionMatrix * p; }', fragmentShader: 'uniform sampler2D t; varying vec2 u; varying vec3 n, v; void main(){ vec3 N = normalize(n); float f = max(dot(N, normalize(v)), 0.), l = 0.72 + 0.36 * max(dot(N, normalize(vec3(-.5,.6,.7))), 0.); vec3 c = texture2D(t, u).rgb * l; c = mix(vec3(.72,.86,.92), c, smoothstep(0., .42, f)); gl_FragColor = vec4(c, 1.); }' })
    this.paint(picture); if (matchMedia('(prefers-reduced-motion: reduce)').matches) this.spin = false
    this.ball = new T.Mesh(new T.SphereGeometry(1, 96, 64), mat); this.scene.add(this.ball)
    canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); this.points.set(e.pointerId, [e.clientX, e.clientY]); this.spin = false; this.grab = { x: e.clientX, y: e.clientY, moved: this.points.size > 1 } })
    canvas.addEventListener('pointermove', e => {
      const was = this.points.get(e.pointerId); if (!was || !this.grab) return; this.points.set(e.pointerId, [e.clientX, e.clientY])
      if (this.points.size === 2) { const [a, b] = [...this.points.values()] as [[number, number], [number, number]], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (this.pinch) this.zoom(this.pinch / d); this.pinch = d; return }
      if (Math.hypot(e.clientX - this.grab.x, e.clientY - this.grab.y) > 5) this.grab.moved = true
      if (this.grab.moved) { const k = (this.dist - 1) * 0.055; this.toLon -= (e.clientX - was[0]) * k / Math.max(0.3, Math.cos(this.lat * Math.PI / 180)); this.toLat = Math.max(-86, Math.min(86, this.toLat + (e.clientY - was[1]) * k)); this.lat = this.toLat; this.lon = this.toLon }
    })
    const up = (e: PointerEvent) => { this.points.delete(e.pointerId); this.pinch = 0; if (this.grab && !this.grab.moved && e.type === 'pointerup') { const p = this.at(e.clientX, e.clientY); if (p) this.onPick(...p) } if (!this.points.size) this.grab = null }
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('wheel', e => { e.preventDefault(); this.zoom(e.deltaY > 0 ? 1.18 : 0.85) }, { passive: false }); this.loop()
  }
  /** Changes the picture on the ball. The small one is soft, the real one shows its cells. */
  paint(p: HTMLCanvasElement | HTMLImageElement) { const x = new T.Texture(p); x.needsUpdate = true; x.colorSpace = T.NoColorSpace; x.magFilter = p instanceof HTMLImageElement ? T.LinearFilter : T.NearestFilter; x.anisotropy = 8; this.skin.value?.dispose(); this.skin.value = x }
  lonAt(v: number) { this.lon = this.toLon = v }
  zoom(k: number) { this.toDist = 1 + Math.max(0.12, Math.min(4.6, (this.toDist - 1) * k)) }
  goTo(lat: number, lon: number, dist = 1.9) { this.spin = false; this.toLat = lat; this.toLon = this.lon + ((lon - this.lon + 540) % 360 + 360) % 360 - 180; this.toDist = Math.min(this.toDist, dist) }
  private at(x: number, y: number): [number, number] | null { const r = this.canvas.getBoundingClientRect(), ray = new T.Raycaster(); ray.setFromCamera(new T.Vector2((x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2), this.camera); const h = ray.intersectObject(this.ball)[0]; return h ? [Math.asin(h.point.y / h.point.length()) * 180 / Math.PI, Math.atan2(-h.point.z, h.point.x) * 180 / Math.PI] : null }
  /** Place on the screen, or null when it is behind the globe. */
  screen(lat: number, lon: number): [number, number] | null { const p = onGlobe(lat, lon), c = this.camera.position; if (p.dot(c) < 1.03) return null; p.project(this.camera); return [(p.x + 1) / 2 * this.canvas.clientWidth, (1 - p.y) / 2 * this.canvas.clientHeight] }
  private readonly loop = () => {
    if (!this.alive) return
    requestAnimationFrame(this.loop); const w = this.canvas.clientWidth, h = this.canvas.clientHeight; if (!w || !h) return
    if (this.canvas.width !== Math.floor(w * this.gl.getPixelRatio()) || this.canvas.height !== Math.floor(h * this.gl.getPixelRatio())) this.gl.setSize(w, h, false)
    if (this.spin) this.toLon += 0.03; this.lat += (this.toLat - this.lat) * 0.12; this.lon += (this.toLon - this.lon) * 0.12; this.dist += (this.toDist - this.dist) * 0.14
    const [sx, sy] = this.shift(), near = Math.min(1, (this.dist - 1) / 1.5); this.camera.aspect = w / h; this.camera.fov = w < h ? 46 : 32; this.camera.setViewOffset(w, h, -sx * w * near, -sy * h * near, w, h); this.camera.position.copy(onGlobe(this.lat, this.lon, this.dist)); this.camera.lookAt(0, 0, 0); this.camera.updateMatrixWorld(); this.gl.render(this.scene, this.camera); this.onFrame()
  }
  close() { this.alive = false; this.gl.dispose(); this.gl.forceContextLoss() }
}
