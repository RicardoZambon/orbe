// Turns the raw sources into two small files: src/data/earth.bin (grids) and src/data/places.json (names, rivers).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { gzipSync, inflateSync } from 'node:zlib'
import { fromArrayBuffer } from 'geotiff'
// @ts-expect-error no types
import { File as H5 } from 'jsfive'
import { GH, GW, blocksOf } from '../src/world/geo.ts'
const DIR = 'data/raw/earth/', N = GW * GH
const buf = (f: string) => { const b = readFileSync(DIR + f); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer }
const json = (f: string) => JSON.parse(readFileSync(`${DIR}ne_50m_${f}.json`, 'utf8')).features as { properties: Record<string, any>; geometry: { type: string; coordinates: any } }[]
const at = (x: number, y: number) => Math.max(0, Math.min(GH - 1, y)) * GW + ((x % GW) + GW) % GW

// --- Sea floor: GEBCO at 0.1 degree, south first ---
const g = new H5(buf('gebco06.grd'), 'g').get('z').value as number[], sea = new Float32Array(N)
for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) sea[y * GW + x] = g[(GH - 1 - y) * GW + x]!

// --- Land height: terrain tiles in web Mercator, 8192 points around ---
function png(b: Buffer): Uint8Array {
  let p = 8; const parts: Buffer[] = []
  while (p < b.length) { const n = b.readUInt32BE(p), t = b.toString('latin1', p + 4, p + 8); if (t === 'IDAT') parts.push(b.subarray(p + 8, p + 8 + n)); p += n + 12 }
  const s = inflateSync(Buffer.concat(parts)), out = new Uint8Array(256 * 768)
  for (let y = 0; y < 256; y++) {
    const f = s[y * 769]!
    for (let x = 0; x < 768; x++) {
      const v = s[y * 769 + 1 + x]!, a = x > 2 ? out[y * 768 + x - 3]! : 0, u = y ? out[(y - 1) * 768 + x]! : 0, c = x > 2 && y ? out[(y - 1) * 768 + x - 3]! : 0
      let q = 0; if (f === 1) q = a; else if (f === 2) q = u; else if (f === 3) q = (a + u) >> 1; else if (f === 4) { const e = a + u - c, i = Math.abs(e - a), j = Math.abs(e - u), k = Math.abs(e - c); q = i <= j && i <= k ? a : j <= k ? u : c }
      out[y * 768 + x] = v + q
    }
  }
  return out
}
const M = 8192, merc = new Float32Array(M * M)
for (let tx = 0; tx < 32; tx++) for (let ty = 0; ty < 32; ty++) {
  const t = png(readFileSync(`${DIR}tiles/${tx}_${ty}.png`))
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const i = (y * 256 + x) * 3; merc[(ty * 256 + y) * M + tx * 256 + x] = t[i]! * 256 + t[i + 1]! + t[i + 2]! / 256 - 32768 }
}
const mercY = (lat: number) => (0.5 - Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)) / (2 * Math.PI)) * M

// --- Climate and share of land ---
const kg = await (await fromArrayBuffer(buf('kg/1991_2020/koppen_geiger_0p1.tif'))).getImage(), cls = new Uint8Array((await kg.readRasters())[0] as ArrayLike<number>)
const fine = await (await fromArrayBuffer(buf('kg/1991_2020/koppen_geiger_0p00833333.tif'))).getImage(), land = new Float32Array(N), FW = fine.getWidth(), k = FW / GW
for (let y = 0; y < GH; y += 100) {
  const r = (await fine.readRasters({ window: [0, y * k, FW, (y + 100) * k] }))[0] as Uint8Array
  for (let j = 0; j < 100 * k; j++) for (let i = 0; i < FW; i++) if (r[j * FW + i]) land[(y + Math.floor(j / k)) * GW + Math.floor(i / k)]! += 1 / (k * k)
}

// --- Lakes: share of each cell, and which lake ---
const lake = new Float32Array(N), lakeId = new Uint16Array(N), levels: number[] = [0], S = 5
for (const f of json('lakes')) {
  const polys: [number, number][][][] = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates
  const cells = new Map<number, number>()
  for (const poly of polys) {
    let lo = 90, hi = -90; for (const [, b] of poly[0]!) { lo = Math.min(lo, b); hi = Math.max(hi, b) }
    for (let j = Math.floor((90 - hi) * 10 * S); j <= (90 - lo) * 10 * S; j++) {
      const lat = 90 - (j + 0.5) / (10 * S), cut: number[] = []
      for (const ring of poly) for (let n = 0; n + 1 < ring.length; n++) { const [a, b] = ring[n]!, [c, d] = ring[n + 1]!; if (b > lat !== d > lat) cut.push(a + (lat - b) / (d - b) * (c - a)) }
      cut.sort((a, b) => a - b)
      for (let n = 0; n + 1 < cut.length; n += 2) for (let i = Math.ceil((cut[n]! + 180) * 10 * S - 0.5); i <= (cut[n + 1]! + 180) * 10 * S - 0.5; i++) { const c = at(Math.floor(i / S), Math.floor(j / S)); cells.set(c, (cells.get(c) ?? 0) + 1 / (S * S)) }
    }
  }
  if (![...cells.values()].some(v => v > 0.45)) continue
  const full = [...cells].filter(c => c[1] > 0.7).map(c => c[0]), hs: number[] = []
  for (const c of full.length ? full : [...cells.keys()]) { const lat = 90 - (Math.floor(c / GW) + 0.5) / 10; hs.push(merc[Math.floor(mercY(lat)) * M + Math.floor((c % GW + 0.5) / GW * M)]!) }
  hs.sort((a, b) => a - b)
  const id = levels.length; levels.push(Math.max(0, Math.round((blocksOf(Math.max(0, hs[hs.length >> 1]!))))))
  for (const [c, v] of cells) if (v > lake[c]!) { lake[c] = Math.min(1, v); lakeId[c] = id }
}
// The climate source leaves large lakes empty. They are land with a lake on it, not sea.
for (let c = 0; c < N; c++) if (lake[c]! > 0) land[c] = Math.min(1, land[c]! + lake[c]!)
// A lake touches the cells around it, so that its shore can be interpolated.
for (let c = 0; c < N; c++) if (!lakeId[c]) { const x = c % GW, y = (c / GW) | 0; for (let j = -1; j < 2 && !lakeId[c]; j++) for (let i = -1; i < 2; i++) { const o = at(x + i, y + j); if (lake[o]! > 0) { lakeId[c] = lakeId[o]!; break } } }

// --- Heights in quarter blocks, and roughness ---
const hq = new Int16Array(N), rough = new Uint8Array(N)
let top = 0
for (let y = 0; y < GH; y++) {
  const lat = 90 - y / 10, y0 = lat > 85 ? -1 : Math.floor(mercY(lat)), y1 = lat - 0.1 < -85 ? -1 : Math.max(y0 + 1, Math.ceil(mercY(lat - 0.1)))
  for (let x = 0; x < GW; x++) {
    const c = y * GW + x; let e = Math.max(0, sea[c]!), sd = 0
    if (y0 >= 0 && y1 > 0) {
      const x0 = Math.floor(x / GW * M), x1 = Math.ceil((x + 1) / GW * M); let n = 0, s = 0, q = 0
      for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) { const v = Math.max(0, merc[j * M + i % M]!); n++; s += v; q += v * v }
      e = s / n; sd = Math.sqrt(Math.max(0, q / n - e * e))
    }
    // Ridges stay visible: the cell keeps part of its own peaks.
    const b = land[c]! >= 0.5 ? blocksOf(e + sd * 0.6) : Math.min(-1.5, blocksOf(Math.min(-8, sea[c]!)))
    hq[c] = Math.round(land[c]! >= 0.5 ? b * 4 : b) * (land[c]! >= 0.5 ? 1 : 4); rough[c] = Math.min(15, Math.round(sd / 28)); top = Math.max(top, b)
  }
}
// Climate for the shore and for small islands: the nearest known class.
for (let pass = 0; pass < 6; pass++) { const was = cls.slice(); for (let c = 0; c < N; c++) if (!was[c]) { const x = c % GW, y = (c / GW) | 0; for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const v = was[at(x + i!, y + j!)]!; if (v) { cls[c] = v; break } } } }
for (let c = 0; c < N; c++) if (!cls[c]) { const l = Math.abs(90 - Math.floor(c / GW) / 10); if (land[c]! > 0.3) cls[c] = l > 75 ? 30 : l > 65 ? 29 : l > 50 ? 27 : l > 35 ? 15 : l > 23 ? 14 : 1 }

// --- Pack: each plane is stored as the difference to a guess from its neighbours ---
const planes: Uint8Array[] = []
const lo = new Uint8Array(N), hi = new Uint8Array(N), mix = new Uint8Array(N), idl = new Uint8Array(N), idh = new Uint8Array(N)
for (let c = 0; c < N; c++) {
  const x = c % GW, y = (c / GW) | 0, l = x ? hq[c - 1]! : 0, u = y ? hq[c - GW]! : 0, d = x && y ? hq[c - GW - 1]! : 0
  const guess = Math.max(Math.min(l, u), Math.min(Math.max(l, u), l + u - d)), v = hq[c]! - guess, z = v < 0 ? -2 * v - 1 : 2 * v
  lo[c] = z & 255; hi[c] = z >> 8; mix[c] = Math.round(land[c]! * 15) | Math.round(lake[c]! * 15) << 4; idl[c] = lakeId[c]! & 255; idh[c] = lakeId[c]! >> 8
}
planes.push(lo, hi, cls, mix, rough, idl, idh)
mkdirSync('src/data', { recursive: true })
const head = Buffer.alloc(2 + levels.length * 2); head.writeUInt16LE(levels.length, 0); levels.forEach((v, n) => head.writeUInt16LE(v, 2 + n * 2))
for (const [n, p] of planes.entries()) console.log(['lo', 'hi', 'climate', 'land+lake', 'rough', 'id', 'id2'][n], (gzipSync(p, { level: 9 }).length / 1e6).toFixed(2), 'MB')
const all = gzipSync(Buffer.concat([...planes, head]), { level: 9 }); writeFileSync('src/data/earth.bin', all)

// --- Names ---
const BR: Record<string, string> = { Moscovo: 'Moscou', 'Nova Iorque': 'Nova York', Amesterdão: 'Amsterdã', Copenhaga: 'Copenhague', Bagdade: 'Bagdá', Teerão: 'Teerã', Helsínquia: 'Helsinque', Singapura: 'Singapura', Banguecoque: 'Bangkok', Adis: 'Adis', Bucareste: 'Bucareste', Belgrado: 'Belgrado', Nairóbi: 'Nairóbi', Hanói: 'Hanói', Riade: 'Riad', Doa: 'Doha', Antananarivo: 'Antananarivo', Iaundé: 'Iaundé', Joanesburgo: 'Joanesburgo', Praga: 'Praga', Bona: 'Bonn', Islamabade: 'Islamabad', Daca: 'Daca', 'Golfo Pérsico': 'Golfo Pérsico', Hamburgo: 'Hamburgo', Carachi: 'Karachi', Oslo: 'Oslo', Telavive: 'Tel Aviv', Caxemira: 'Caxemira', Dubai: 'Dubai', Estugarda: 'Stuttgart', Francoforte: 'Frankfurt', Zagrebe: 'Zagreb', Vílnius: 'Vilnius', Quioto: 'Kyoto', 'Cidade de Ho Chi Minh': 'Ho Chi Minh', 'São Francisco': 'São Francisco', Montreal: 'Montreal', Vancôver: 'Vancouver' }
const pt = new Intl.DisplayNames(['pt-BR'], { type: 'region' }), en = new Intl.DisplayNames(['en'], { type: 'region' })
const cap = (s: string) => s === s.toUpperCase() ? s.toLowerCase().replace(/(^|[\s(-])\p{L}/gu, m => m.toUpperCase()) : s
type Place = [kind: string, pt: string, en: string, lat: number, lon: number, rank: number]
const places: Place[] = [], r2 = (v: number) => Math.round(v * 100) / 100
for (const f of json('populated_places')) { const p = f.properties, a = p.NAME_PT || p.NAME, [lon, lat] = f.geometry.coordinates; places.push(['c', BR[a] ?? a, p.NAME_EN || p.NAME, r2(lat), r2(lon), p.SCALERANK]) }
for (const f of json('admin_0_countries')) { const p = f.properties, iso = /^[A-Z]{2}$/.test(p.ISO_A2_EH ?? '') ? p.ISO_A2_EH : ''; places.push(['n', iso ? pt.of(iso)! : p.NAME_PT || p.NAME, iso ? en.of(iso)! : p.NAME_EN, r2(p.LABEL_Y), r2(p.LABEL_X), Math.round(p.MIN_LABEL)]) }
const middle = (f: { geometry: { type: string; coordinates: any } }): [number, number] => {
  const polys: [number, number][][][] = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates; let best = 0, out: [number, number] = [0, 0]
  for (const [ring] of polys) { let a = 0, x = 0, y = 0; for (let n = 0; n + 1 < ring!.length; n++) { const [p, q] = ring![n]!, [r, s] = ring![n + 1]!, c = p * s - r * q; a += c; x += (p + r) * c; y += (q + s) * c } if (Math.abs(a) > best) { best = Math.abs(a); out = [x / 3 / a, y / 3 / a] } }
  return out
}
for (const f of json('geography_regions_polys')) { const p = f.properties; if (/Continent/i.test(p.FEATURECLA)) continue; const [lon, lat] = middle(f); places.push([/range|mount/i.test(p.FEATURECLA) ? 'm' : /desert/i.test(p.FEATURECLA) ? 'd' : /island/i.test(p.FEATURECLA) ? 'i' : 'r', cap(p.NAME_PT || p.NAME), cap(p.NAME_EN || p.NAME), r2(lat), r2(lon), p.SCALERANK]) }
for (const f of json('geography_marine_polys')) { const p = f.properties, [lon, lat] = middle(f); places.push(['s', cap(p.name_pt || p.name), cap(p.name_en || p.name), r2(lat), r2(lon), p.scalerank]) }
for (const f of json('lakes')) { const p = f.properties; if (p.name && p.scalerank < 3) { const [lon, lat] = middle(f); places.push(['l', cap(p.name_pt || p.name), cap(p.name_en || p.name), r2(lat), r2(lon), p.scalerank + 2]) } }
// --- Rivers: lines in hundredths of a degree, first point and then steps ---
const rivers: [rank: number, line: number[]][] = []
for (const f of json('rivers_lake_centerlines')) {
  for (const line of (f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.coordinates) as [number, number][][]) {
    const out: number[] = []; let a = 0, b = 0
    for (const [lon, lat] of line) { const x = Math.round(lon * 100), y = Math.round(lat * 100); if (out.length && x === a && y === b) continue; out.push(x - a, y - b); a = x; b = y }
    if (out.length > 3) rivers.push([f.properties.scalerank, out])
  }
}
writeFileSync('src/data/places.json', JSON.stringify({ places, rivers }))
console.log('grid', (all.length / 1e6).toFixed(2), 'MB; highest', top.toFixed(1), 'blocks; lakes', levels.length - 1, '; places', places.length, '; rivers', rivers.length, '; json', JSON.stringify({ places, rivers }).length)
