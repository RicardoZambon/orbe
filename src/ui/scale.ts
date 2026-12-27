import { show, t, type Layer } from './store.ts'
/** Land tints of a relief map: one hue from pale to deep. */
export const RAMP = ['#FBF3DA', '#F0D898', '#DDB357', '#B98425', '#86560F', '#4E2F08']
/** Two hues that stay apart for colour-blind readers. Brown is bad, blue-green is good. */
export const SPLIT = ['#7A3E06', '#C07F35', '#E9CF9F', '#F2F0E8', '#A9D3CF', '#4A9C98', '#0C5A5F']
export type Scale = { stops: number[]; colors: string[] }
const seq = (...stops: number[]): Scale => ({ stops, colors: RAMP }), split = (stops: number[], turn = false): Scale => ({ stops, colors: turn ? [...SPLIT].reverse() : SPLIT })
const SCALES: Record<Layer, Scale> = {
  relation: split([-50, -25, -8, 8, 25, 45]), support: split([25, 35, 45, 50, 55, 65]), growth: split([-2, 0, 1, 2, 3.5, 5.5]), food: split([-20, -10, -3, 3, 10, 25], true),
  perHead: seq(1500, 5000, 12000, 25000, 50000), cleanShare: seq(10, 20, 35, 55, 75), co2Head: seq(0.5, 2, 5, 9, 15), hunger: seq(2.6, 5, 10, 20, 30), tension: seq(10, 30, 50, 70, 90), partner: seq(0.5, 2, 5, 10, 20),
}
export const scaleOf = (l: Layer) => SCALES[l]
export function color(s: Scale, v: number): string { if (!Number.isFinite(v)) return ''; let n = 0; while (n < s.stops.length && v >= s.stops[n]!) n++; return s.colors[n]! }
export function legend(l: Layer) {
  const s = SCALES[l]
  return s.colors.map((color, n) => ({ color, text: n === 0 ? '< ' + show(l, s.stops[0]!).replace('< ', '') : n === s.stops.length ? '≥ ' + show(l, s.stops[n - 1]!) : show(l, s.stops[n - 1]!).replace('< ', '').replace('%', '') + ' ' + t('to') + ' ' + show(l, s.stops[n]!).replace('US$ ', '') }))
}
