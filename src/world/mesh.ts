import { MATERIALS, Shape, WATER, boxesOf, isWater, lightOf, matOf, opaque, shapeOf, turnOf, isPlant } from './blocks.ts'
import { CS } from './gen.ts'

/** Every vertex: a = position in sixteenths and texture layer, b = side, corner shade, sky light, kind. */
export type Mesh = { a: Int16Array; b: Uint8Array; quads: number }
export type SectionMesh = { solid: Mesh | null; water: Mesh | null }
/** Two drawings for each material: top and side. */
const SLOT = new Uint8Array(128); MATERIALS.forEach((m, i) => { SLOT[m.id] = i })
const RINGS = new Uint8Array(128); for (const m of MATERIALS) RINGS[m.id] = m.side === 'rings' ? 1 : 0
const UNDER = new Uint8Array(128); for (const m of MATERIALS) UNDER[m.id] = m.side && m.side !== 'rings' ? MATERIALS.find(o => o.key === m.side)!.id : m.id
/** Sides: 0 +x, 1 -x, 2 +y, 3 -y, 4 +z, 5 -z. From 6: slopes. */
export const layerOf = (mat: number, side: number) => side === 2 ? SLOT[mat]! * 2 : side === 3 ? SLOT[UNDER[mat]!]! * 2 : SLOT[mat]! * 2 + 1

export class Builder {
  a = new Int16Array(4096 * 4); b = new Uint8Array(4096 * 4); n = 0
  v(x: number, y: number, z: number, layer: number, side: number, shade: number, sky: number, kind: number) {
    let o = this.n * 4; if (o >= this.a.length) { const a = new Int16Array(o * 2), b = new Uint8Array(o * 2); a.set(this.a); b.set(this.b); this.a = a; this.b = b }
    this.a[o] = x; this.a[o + 1] = y; this.a[o + 2] = z; this.a[o + 3] = layer; this.b[o] = side; this.b[o + 1] = shade; this.b[o + 2] = sky; this.b[o + 3] = kind; this.n++; o = 0
  }
  done(): Mesh | null { return this.n ? { a: this.a.slice(0, this.n * 4), b: this.b.slice(0, this.n * 4), quads: this.n / 4 } : null }
}
const P = CS + 2, PP = P * P
const SHADE = [118, 168, 212, 255]
/** Axis of the face, and the two axes along it. The order makes the front side turn outwards. */
const FACE: [axis: number, u: number, v: number, sign: number][] = [[0, 2, 1, 1], [0, 2, 1, -1], [1, 0, 2, 1], [1, 0, 2, -1], [2, 0, 1, 1], [2, 0, 1, -1]]
const STEP = [1, PP, P]
const kindOf = (b: number) => lightOf(b) ? 1 : glassy(b) ? 4 : 0
const glassy = (b: number) => { const m = matOf(b); return m >= 59 && m <= 61 }
/** Glass and water hide only the faces towards the same material. */
const covers = (other: number, b: number) => opaque(other) || (other !== 0 && matOf(other) === matOf(b) && shapeOf(other) === 0)

/** Turns one section into triangles. Equal faces side by side become one. */
export function meshSection(blocks: Uint16Array, tops: Uint8Array, s: number, deep?: Uint8Array): SectionMesh {
  const out = new Builder(), wet = new Builder(), mask = new Int32Array(CS * CS), blk = new Uint16Array(CS * CS), base = s * CS
  const light = (i: number) => { const y = Math.floor(i / PP) - 1 + base, t = tops[i % PP]!; return y >= t ? 255 : Math.max(70, 150 - (t - y) * 9) }
  for (let side = 0; side < 6; side++) {
    const [ax, u, v, sign] = FACE[side]!, sa = STEP[ax]!, su = STEP[u]!, sv = STEP[v]!, out1 = sa * sign
    for (let d = 0; d < CS; d++) {
      let any = false
      for (let j = 0; j < CS; j++) for (let i = 0; i < CS; i++) {
        const at = (d + 1) * sa + (i + 1) * su + (j + 1) * sv, b = blocks[at]!; let key = 0
        if (b !== 0 && shapeOf(b) === 0 && !isWater(b)) {
          const o = at + out1
          if (!covers(blocks[o]!, b)) {
            // Corner shade from the three blocks that touch each corner, and sky light from the four open cells.
            const w = opaque(blocks[o - su]!) ? 1 : 0, e = opaque(blocks[o + su]!) ? 1 : 0, n = opaque(blocks[o - sv]!) ? 1 : 0, f = opaque(blocks[o + sv]!) ? 1 : 0
            const wn = opaque(blocks[o - su - sv]!) ? 1 : 0, en = opaque(blocks[o + su - sv]!) ? 1 : 0, wf = opaque(blocks[o - su + sv]!) ? 1 : 0, ef = opaque(blocks[o + su + sv]!) ? 1 : 0
            const c0 = w && n ? 0 : 3 - w - n - wn, c1 = e && n ? 0 : 3 - e - n - en, c2 = e && f ? 0 : 3 - e - f - ef, c3 = w && f ? 0 : 3 - w - f - wf
            const l0 = light(o)
            const sky = (a: number, p: boolean, q: number, r: boolean, g: number, h: boolean) => { let t = l0, k = 1; if (!p) { t += light(a); k++ } if (!r) { t += light(q); k++ } if (!h && !(p && r)) { t += light(g); k++ } return Math.min(7, Math.round(t / k / 36.4)) }
            const s0 = sky(o - su, !!w, o - sv, !!n, o - su - sv, !!wn), s1 = sky(o + su, !!e, o - sv, !!n, o + su - sv, !!en), s2 = sky(o + su, !!e, o + sv, !!f, o + su + sv, !!ef), s3 = sky(o - su, !!w, o + sv, !!f, o - su + sv, !!wf)
            key = 1 << 30 | c0 | c1 << 2 | c2 << 4 | c3 << 6 | s0 << 8 | s1 << 11 | s2 << 14 | s3 << 17; any = true
          }
        }
        mask[i + j * CS] = key; blk[i + j * CS] = b
      }
      if (!any) continue
      for (let j = 0; j < CS; j++) for (let i = 0; i < CS;) {
        const key = mask[i + j * CS]!; if (!key) { i++; continue }
        const b = blk[i + j * CS]!; let w = 1, h = 1
        while (i + w < CS && mask[i + w + j * CS] === key && blk[i + w + j * CS] === b) w++
        grow: while (j + h < CS) { for (let k = 0; k < w; k++) if (mask[i + k + (j + h) * CS] !== key || blk[i + k + (j + h) * CS] !== b) break grow; h++ }
        for (let q = 0; q < h; q++) for (let k = 0; k < w; k++) mask[i + k + (j + q) * CS] = 0
        const c = [key & 3, key >> 2 & 3, key >> 4 & 3, key >> 6 & 3], sk = [key >> 8 & 7, key >> 11 & 7, key >> 14 & 7, key >> 17 & 7]
        const layer = layerOf(matOf(b), side), kind = kindOf(b), a0 = (d + (sign > 0 ? 1 : 0)) * 16, us = [i, i + w, i + w, i], vs = [j, j, j + h, j + h]
        // Turn the diagonal so that the shade is even, and the order so that the face looks outwards.
        const first = c[0]! + c[2]! + (sk[0]! + sk[2]!) / 8 < c[1]! + c[3]! + (sk[1]! + sk[3]!) / 8 ? 1 : 0, into = kind === 4 ? wet : out, back = (side === 0 || side === 2 || side === 5)
        for (let q = 0; q < 4; q++) { const n = back ? (first + 4 - q) & 3 : (first + q) & 3, p = [0, 0, 0]; p[ax] = a0; p[u] = us[n]! * 16; p[v] = vs[n]! * 16; into.v(p[0]!, p[1]!, p[2]!, layer, side, SHADE[c[n]!]!, sk[n]! * 36, kind) }
        i += w
      }
    }
  }
  // Everything that is not a full cube.
  for (let y = 0; y < CS; y++) for (let z = 0; z < CS; z++) for (let x = 0; x < CS; x++) {
    const at = (y + 1) * PP + (z + 1) * P + x + 1, b = blocks[at]!; if (b === 0) continue
    const shape = shapeOf(b)
    if (isWater(b)) { water(wet, blocks, at, x, y, z, deep); continue }
    if (shape === 0) continue
    // A roof block covers its own place. Its light is the one of the air above it.
    const sky = shape === Shape.plant ? light(at) : Math.max(light(at), light(at + PP)), kind = kindOf(b), into = kind === 4 ? wet : out, mat = matOf(b), X = x * 16, Y = y * 16, Z = z * 16
    if (shape === Shape.plant) { cross(out, X, Y, Z, layerOf(mat, 0), sky); continue }
    // Blocks around make the shape a little darker near walls and floors.
    let near = 0; for (let k = 0; k < 6; k++) if (opaque(blocks[at + STEP[FACE[k]![0]]! * FACE[k]![3]]!)) near++
    const shade = 255 - near * 13
    if (shape === Shape.slope) { slope(into, blocks, at, X, Y, Z, turnOf(b), mat, shade, sky, kind); continue }
    for (const q of boxesOf(b)) for (let side = 0; side < 6; side++) {
      const [ax, u, v, sign] = FACE[side]!, face = sign > 0 ? q[ax + 3]! : q[ax]!
      if ((face === 0 || face === 16) && opaque(blocks[at + STEP[ax]! * sign]!)) continue
      const back = side === 0 || side === 2 || side === 5, us = [q[u]!, q[u + 3]!, q[u + 3]!, q[u]!], vs = [q[v]!, q[v]!, q[v + 3]!, q[v + 3]!], o = [X, Y, Z]
      for (let k = 0; k < 4; k++) { const n = back ? (4 - k) & 3 : k, p = [0, 0, 0]; p[ax] = o[ax]! + face; p[u] = o[u]! + us[n]!; p[v] = o[v]! + vs[n]!; into.v(p[0]!, p[1]!, p[2]!, layerOf(mat, side), side, shade, sky, kind) }
    }
  }
  return { solid: out.done(), water: wet.done() }
}
function cross(o: Builder, X: number, Y: number, Z: number, layer: number, sky: number) {
  for (const [x0, z0, x1, z1] of [[1, 1, 15, 15], [1, 15, 15, 1]] as const) for (const turn of [0, 1]) {
    const p = [[x0, 0, z0], [x1, 0, z1], [x1, 16, z1], [x0, 16, z0]]; if (turn) p.reverse()
    for (const [x, y, z] of p) o.v(X + x!, Y + y!, Z + z!, layer, 10, y ? 255 : 190, sky, y ? 2 : 0)
  }
}
/** A ramp. `turn` is the high side: north, east, south, west, and from 4 upside down. */
function slope(o: Builder, blocks: Uint16Array, at: number, X: number, Y: number, Z: number, turn: number, mat: number, shade: number, sky: number, kind: number) {
  const flip = turn > 3, n = turn & 3
  const put = (pts: number[][], side: number) => {
    const real = pts.map(([x, y, z]) => { for (let k = 0; k < n; k++) [x, z] = [16 - z!, x]; return [x!, flip ? 16 - y! : y!, z!] }); if (flip) real.reverse()
    for (const [x, y, z] of real) o.v(X + x!, Y + y!, Z + z!, layerOf(mat, side > 5 ? 2 : side), side, shade, sky, kind)
  }
  // Drawn with the high side to the north, then turned.
  const spin = (s: number) => { const ring = [5, 0, 4, 1]; const i = ring.indexOf(s); return i < 0 ? s : ring[(i + n) & 3]! }, open = (s: number) => !opaque(blocks[at + STEP[FACE[s]![0]]! * FACE[s]![3]]!)
  put([[0, 0, 16], [16, 0, 16], [16, 16, 0], [0, 16, 0]], (flip ? 11 : 6) + (n === 0 ? 0 : n === 1 ? 1 : n === 2 ? 2 : 3))
  if (open(spin(5))) put([[16, 0, 0], [0, 0, 0], [0, 16, 0], [16, 16, 0]], spin(5))
  if (open(flip ? 2 : 3)) put([[0, 0, 0], [16, 0, 0], [16, 0, 16], [0, 0, 16]], flip ? 2 : 3)
  if (open(spin(0))) put([[16, 0, 16], [16, 0, 0], [16, 16, 0], [16, 16, 0]], spin(0))
  if (open(spin(1))) put([[0, 0, 0], [0, 0, 16], [0, 16, 0], [0, 16, 0]], spin(1))
}
function water(o: Builder, blocks: Uint16Array, at: number, x: number, y: number, z: number, below?: Uint8Array) {
  const above = blocks[at + PP]!, X = x * 16, Y = y * 16, Z = z * 16, topY = isWater(above) ? 16 : 14
  let deep = 1, k = 1; while (k < 6 && at - k * PP >= 0 && isWater(blocks[at - k * PP]!)) { deep++; k++ }
  if (below && at - k * PP < 0) deep = Math.min(6, deep + below[at % PP]!)
  const d = deep * 40
  const L = SLOT[WATER]! * 2
  if (!isWater(above) && !opaque(above)) for (const [i, k] of [[0, 0], [0, 16], [16, 16], [16, 0]] as const) o.v(X + i, Y + topY, Z + k, L, 2, d, 255, 3)
  for (const [side, dx, dz] of [[0, 1, 0], [1, -1, 0], [4, 0, 1], [5, 0, -1]] as const) {
    const n = blocks[at + dx + dz * P]!; if (n !== 0 && !isPlant(n)) continue
    const p = side === 0 ? [[16, 0, 16], [16, 0, 0], [16, topY, 0], [16, topY, 16]] : side === 1 ? [[0, 0, 0], [0, 0, 16], [0, topY, 16], [0, topY, 0]] : side === 4 ? [[0, 0, 16], [16, 0, 16], [16, topY, 16], [0, topY, 16]] : [[16, 0, 0], [0, 0, 0], [0, topY, 0], [16, topY, 0]]
    for (const [i, j, k] of p) o.v(X + i!, Y + j!, Z + k!, L, side, d, 255, 3)
  }
}
