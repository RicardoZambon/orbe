import * as T from 'three'
import type { Earth } from '../world/earth.ts'
import { GH, GW } from '../world/geo.ts'
const CLASS = [0, 0x3f7a49, 0x4a834c, 0xa9a653, 0xe6cf98, 0xb9ac7c, 0xc9b06a, 0xb8b27a, 0xa3a45c, 0x9aa25c, 0x8fa05c, 0x7fa056, 0x86a35c, 0x8aa263, 0x7a9f55, 0x7ba25a, 0x82a166, 0x8b9b62, 0x7f9a5c, 0x6f8c57, 0xb9c6bd, 0x7f9c5b, 0x749459, 0x648558, 0xb4c3bb, 0x7f9c5b, 0x6f9058, 0x5f8258, 0xb0c0ba, 0xa9ab8c, 0xf2f5f7]
/** Paints the Earth from the same data as the blocks. */
export function paintEarth(e: Earth): HTMLCanvasElement {
  const w = GW / 2, h = GH / 2, c = document.createElement('canvas'); c.width = w; c.height = h
  const g = c.getContext('2d')!, im = g.createImageData(w, h), d = im.data
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * 2 * GW + x * 2, land = (e.mix[i]! & 15) >= 8, lake = (e.mix[i]! >> 4) > 8, H = e.h[i]! / 4, o = (y * w + x) * 4, lat = Math.abs(90 - y / 5); let r: number, q: number, b: number
    if (land && !lake) {
      let v = CLASS[e.cls[i]!]!; const line = 100 - Math.max(0, lat - 12) * 1.75; if (lat < 38 && lat > 20 && e.cls[i] === 4 && x > w * 0.81 && y > h / 2) v = 0xcf8a58; if (H > line - 6) v = 0xeef1f3; else if (H > 45) v = 0xa39c8c
      const s = 1 + Math.max(-0.35, Math.min(0.3, (H - e.h[(y ? i - 2 * GW : i) - (x ? 2 : 0)]! / 4) * 0.045)); r = (v >> 16) * s; q = (v >> 8 & 255) * s; b = (v & 255) * s
    } else { const t = Math.min(1, Math.max(0, -H / 42)); r = 88 - 62 * t; q = 160 - 82 * t; b = 178 - 62 * t; if (lat > 76) { r = r * 0.35 + 150; q = q * 0.35 + 155; b = b * 0.35 + 162 } if (lake) { r = 80; q = 150; b = 172 } }
    d[o] = r; d[o + 1] = q; d[o + 2] = b; d[o + 3] = 255
  }
  g.putImageData(im, 0, 0); return c
}
export const onGlobe = (lat: number, lon: number, r = 1) => { const a = lat * Math.PI / 180, b = lon * Math.PI / 180; return new T.Vector3(Math.cos(a) * Math.cos(b) * r, Math.sin(a) * r, -Math.cos(a) * Math.sin(b) * r) }
export class Globe {
  private readonly gl: T.WebGLRenderer; private readonly scene = new T.Scene(); readonly camera = new T.PerspectiveCamera(32, 1, 0.01, 20); private readonly ball: T.Mesh
  lat = -12; lon = -52; dist = 4.4; private toLat = -12; private toLon = -52; private toDist = 4.4; private alive = true; private grab: { x: number; y: number; moved: boolean } | null = null; private readonly points = new Map<number, [number, number]>(); private pinch = 0; spin = true
  onPick: (lat: number, lon: number) => void = () => {}; onFrame: () => void = () => {}
  constructor(readonly canvas: HTMLCanvasElement, picture: HTMLCanvasElement, private readonly shift: () => [number, number]) {
    this.gl = new T.WebGLRenderer({ canvas, antialias: true, alpha: true }); this.gl.setPixelRatio(Math.min(2, devicePixelRatio))
    const tex = new T.CanvasTexture(picture); tex.colorSpace = T.NoColorSpace; tex.magFilter = T.NearestFilter; tex.anisotropy = 8
    const mat = new T.ShaderMaterial({ uniforms: { t: { value: tex } }, vertexShader: 'varying vec2 u; varying vec3 n, v; void main(){ u = uv; vec4 p = modelViewMatrix * vec4(position,1.); n = normalMatrix * normal; v = -p.xyz; gl_Position = projectionMatrix * p; }', fragmentShader: 'uniform sampler2D t; varying vec2 u; varying vec3 n, v; void main(){ vec3 N = normalize(n); float f = max(dot(N, normalize(v)), 0.), l = 0.72 + 0.36 * max(dot(N, normalize(vec3(-.5,.6,.7))), 0.); vec3 c = texture2D(t, u).rgb * l; c = mix(vec3(.72,.86,.92), c, smoothstep(0., .42, f)); gl_FragColor = vec4(c, 1.); }' })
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
