import { latOf, lonOf } from '../world/geo.ts'
export type Kind = 'c' | 'n' | 'm' | 'd' | 'i' | 'r' | 's' | 'l'
export type Place = [kind: Kind, pt: string, en: string, lat: number, lon: number, rank: number]
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
export class Places {
  private readonly keys: [string, string][]
  constructor(readonly list: Place[]) { this.keys = list.map(p => [plain(p[1]), plain(p[2])]) }
  /** Finds places by a part of the name, in any language and without accents. */
  search(text: string, most = 8): Place[] {
    const q = plain(text.trim()); if (!q) return []
    const hits: [number, Place][] = []; this.keys.forEach((k, i) => { const at = Math.min(...k.map(n => { const p = n.indexOf(q); return p < 0 ? 99 : n === q ? 0 : p === 0 ? 1 : n[p - 1] === ' ' ? 2 : 4 })); if (at < 99) hits.push([at * 6 + this.list[i]![5] + (this.list[i]![0] === 'c' ? 0.5 : 0), this.list[i]!]) })
    return hits.sort((a, b) => a[0] - b[0]).slice(0, most).map(h => h[1])
  }
  /** Nearest places, with the distance in real kilometres. */
  near(x: number, z: number, kinds: string, most: number, far: number): { p: Place; km: number }[] {
    const lat = latOf(z), lon = lonOf(x), out: { p: Place; km: number }[] = []
    for (const p of this.list) { if (!kinds.includes(p[0])) continue; const km = distance(lat, lon, p[3], p[4]); if (km < far) out.push({ p, km }) }
    return out.sort((a, b) => a.km - b.km).slice(0, most)
  }
}
export function distance(a: number, b: number, c: number, d: number): number { const r = Math.PI / 180, s = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 12742 * Math.asin(Math.min(1, Math.sqrt(s))) }
