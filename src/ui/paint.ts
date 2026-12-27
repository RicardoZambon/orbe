import { GH, GW } from '../world/geo.ts'
import type { Grid } from '../world/pack.ts'
const CLASS = [0, 0x3f7a49, 0x4a834c, 0xa9a653, 0xe6cf98, 0xb9ac7c, 0xc9b06a, 0xb8b27a, 0xa3a45c, 0x9aa25c, 0x8fa05c, 0x7fa056, 0x86a35c, 0x8aa263, 0x7a9f55, 0x7ba25a, 0x82a166, 0x8b9b62, 0x7f9a5c, 0x6f8c57, 0xb9c6bd, 0x7f9c5b, 0x749459, 0x648558, 0xb4c3bb, 0x7f9c5b, 0x6f9058, 0x5f8258, 0xb0c0ba, 0xa9ab8c, 0xf2f5f7]
/** Colours of the Earth, one pixel for every `step` cells of the grid. */
export function earthPixels(e: Grid, step: number): { w: number; h: number; data: Uint8ClampedArray<ArrayBuffer> } {
  const w = GW / step, h = GH / step, d = new Uint8ClampedArray(w * h * 4)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * step * GW + x * step, land = (e.mix[i]! & 15) >= 8, lake = (e.mix[i]! >> 4) > 8, H = e.h[i]! / 4, o = (y * w + x) * 4, lat = Math.abs(90 - y * step / 10); let r: number, q: number, b: number
    if (land && !lake) {
      let v = CLASS[e.cls[i]!]!; const line = 100 - Math.max(0, lat - 12) * 1.75; if (lat < 38 && lat > 20 && e.cls[i] === 4 && x > w * 0.81 && y > h / 2) v = 0xcf8a58; if (H > line - 6) v = 0xeef1f3; else if (H > 45) v = 0xa39c8c
      const s = 1 + Math.max(-0.35, Math.min(0.3, (H - e.h[(y ? i - step * GW : i) - (x ? step : 0)]! / 4) * 0.045)); r = (v >> 16) * s; q = (v >> 8 & 255) * s; b = (v & 255) * s
    } else { const t = Math.min(1, Math.max(0, -H / 42)); r = 88 - 62 * t; q = 160 - 82 * t; b = 178 - 62 * t; if (lat > 76) { r = r * 0.35 + 150; q = q * 0.35 + 155; b = b * 0.35 + 162 } if (lake) { r = 80; q = 150; b = 172 } }
    d[o] = r; d[o + 1] = q; d[o + 2] = b; d[o + 3] = 255
  }
  return { w, h, data: d }
}
