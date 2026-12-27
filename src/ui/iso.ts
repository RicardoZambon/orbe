import { MATERIALS, block, boxesOf, isPlant, matOf, Shape } from '../world/blocks.ts'
import type { Cell } from '../game/history.ts'
import { paint, PX } from '../render/textures.ts'
/** Small pictures of blocks and kits, drawn from the south-east and above. */
const art = new Map<string, HTMLCanvasElement>()
function face(id: number, side: boolean): HTMLCanvasElement { const k = `${id}${side}`; let c = art.get(k); if (!c) { c = document.createElement('canvas'); c.width = c.height = PX; const m = MATERIALS.find(x => x.id === id)!, g = c.getContext('2d')!, i = g.createImageData(PX, PX); i.data.set(paint(m, side)); g.putImageData(i, 0, 0); art.set(k, c) } return c }
const icons = new Map<string, string>()
export function blockIcon(mat: number, shape = 0): string {
  const plant = isPlant(mat), key = `${mat},${plant ? 7 : shape}`, old = icons.get(key); if (old) return old
  const c = document.createElement('canvas'); c.width = c.height = 72; const g = c.getContext('2d')!; g.imageSmoothingQuality = 'high'
  if (plant) g.drawImage(face(mat, false), 4, 4, 64, 64)
  else {
    const s = 32, X = s * 0.94, Y = s * 0.5, P = (x: number, y: number, z: number): [number, number] => [36 + (x - z) * X, 36 + (x + z - 1) * Y - (y - 0.5) * s * 1.08], turn = shape === Shape.panel ? 0 : shape === Shape.stairs || shape === Shape.slope ? 0 : 0
    const quad = (o: [number, number], u: [number, number], v: [number, number], im: HTMLCanvasElement, su: number, sv: number, lu: number, lv: number, dark: number) => { g.save(); g.setTransform((u[0] - o[0]) / lu, (u[1] - o[1]) / lu, (v[0] - o[0]) / lv, (v[1] - o[1]) / lv, o[0], o[1]); g.drawImage(im, su, sv, lu, lv, 0, 0, lu, lv); if (dark) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = `rgba(16,30,48,${dark})`; g.fillRect(0, 0, lu, lv) } g.restore() }
    for (const b of [...boxesOf(block(mat, shape, turn))].sort((p, q) => p[0] + p[1] + p[2] - q[0] - q[1] - q[2])) { const [a, y, z, d, e, f] = b.map(v => v / 16) as [number, number, number, number, number, number], w = (d - a) * PX, h = (e - y) * PX, l = (f - z) * PX
      quad(P(a, e, f), P(d, e, f), P(a, y, f), face(mat, true), a * PX, (1 - e) * PX, w, h, 0.18); quad(P(d, e, f), P(d, e, z), P(d, y, f), face(mat, true), (1 - f) * PX, (1 - e) * PX, l, h, 0.38); quad(P(a, e, z), P(d, e, z), P(a, e, f), face(mat, false), a * PX, z * PX, w, l, 0) }
  }
  const url = c.toDataURL(); icons.set(key, url); return url
}
const tone = (c: number, k: number) => `rgb(${[16, 8, 0].map(s => Math.min(255, Math.round((c >> s & 255) * k))).join()})`
export function drawKit(c: HTMLCanvasElement, cells: readonly Cell[], size: readonly [number, number, number]) {
  const g = c.getContext('2d')!, w = size[0] + size[2], s = Math.min(c.width / (w * 0.9), c.height / (w * 0.46 + size[1])) * 0.92, ox = c.width / 2 - (size[0] - size[2]) * 0.87 * s / 2, oy = c.height / 2 + (size[1] - w * 0.45) * s / 2
  const P = (x: number, y: number, z: number) => [ox + (x - z) * 0.87 * s, oy + (x + z) * 0.45 * s - y * s] as const, poly = (p: (readonly [number, number])[], f: string) => { g.beginPath(); p.forEach(([a, b], i) => i ? g.lineTo(a, b) : g.moveTo(a, b)); g.closePath(); g.fillStyle = f; g.fill(); g.strokeStyle = f; g.lineWidth = 0.6; g.stroke() }
  g.clearRect(0, 0, c.width, c.height)
  for (const [x, y, z, b] of [...cells].sort((p, q) => p[0] + p[1] + p[2] - q[0] - q[1] - q[2])) { const col = MATERIALS.find(m => m.id === matOf(b))!.color; for (const q of [...boxesOf(b)].sort((p, r) => p[0] + p[1] + p[2] - r[0] - r[1] - r[2])) { const [a, d, e, f, h, i] = [x + q[0] / 16, y + q[1] / 16, z + q[2] / 16, x + q[3] / 16, y + q[4] / 16, z + q[5] / 16]; poly([P(a, h, i), P(f, h, i), P(f, d, i), P(a, d, i)], tone(col, 0.82)); poly([P(f, h, i), P(f, h, e), P(f, d, e), P(f, d, i)], tone(col, 0.62)); poly([P(a, h, e), P(f, h, e), P(f, h, i), P(a, h, i)], tone(col, 1.06)) } }
}
