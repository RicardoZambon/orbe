import { block, M, Shape } from '../world/blocks.ts'
import type { Cell } from './history.ts'
import type { Kit, Text } from './model.ts'
/** A small language to describe a building. The front looks to the south. A later block takes the place of an earlier one. */
class Plan {
  private readonly at = new Map<string, { s: number; c: Cell }>(); private readonly names: Text[] = []
  step(pt: string, en: string) { this.names.push({ pt, en }); return this }
  put(x: number, y: number, z: number, b: number) { this.at.set(`${x},${y},${z}`, { s: this.names.length - 1, c: [x, y, z, b] }); return this }
  cut(x0: number, y0: number, z0: number, x1 = x0, y1 = y0, z1 = z0) { for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) this.at.delete(`${x},${y},${z}`); return this }
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, b: number) { for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) this.put(x, y, z, b); return this }
  /** Four walls without floor and roof. */
  walls(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, b: number) { return this.box(x0, y0, z0, x1, y1, z0, b).box(x0, y0, z1, x1, y1, z1, b).box(x0, y0, z0, x0, y1, z1, b).box(x1, y0, z0, x1, y1, z1, b) }
  /** A disc, or a ring when `inner` is given. The centre can lie between blocks. */
  disc(cx: number, y: number, cz: number, r: number, b: number | ((x: number, z: number) => number), inner = -1) { for (let z = Math.floor(cz - r); z <= cz + r; z++) for (let x = Math.floor(cx - r); x <= cx + r; x++) { const d = Math.hypot(x - cx, z - cz); if (d <= r && d > inner) this.put(x, y, z, typeof b === 'number' ? b : b(x, z)) } return this }
  kit(id: string, name: Text, more: Partial<Kit>): Kit {
    const all = [...this.at.values()], lo = [0, 1, 2].map(i => Math.min(...all.map(a => a.c[i as 0]))), hi = [0, 1, 2].map(i => Math.max(...all.map(a => a.c[i as 0])))
    const steps = this.names.map((n, s) => ({ name: n, cells: all.filter(a => a.s === s).map(a => [a.c[0] - lo[0]!, a.c[1] - lo[1]!, a.c[2] - lo[2]!, a.c[3]] as Cell).sort((a, b) => a[1] - b[1] || a[2] - b[2] || a[0] - b[0]) })).filter(s => s.cells.length)
    return { id, name, size: [hi[0]! - lo[0]! + 1, hi[1]! - lo[1]! + 1, hi[2]! - lo[2]! + 1], steps, ...more }
  }
}
const m = (key: string) => M[key]!, slab = (k: string, top = false) => block(m(k), Shape.slab, top ? 4 : 0), slope = (k: string, high: number, over = false) => block(m(k), Shape.slope, high + (over ? 4 : 0)), stairs = (k: string, high: number, over = false) => block(m(k), Shape.stairs, high + (over ? 4 : 0)), post = (k: string, along = 0) => block(m(k), Shape.pillar, along), rail = (k: string, side: number) => block(m(k), Shape.rail, side), panel = (k: string, side: number) => block(m(k), Shape.panel, side)
const N = 0, E = 1, S = 2, O = 3
/** Gable roof with the ridge from west to east. */
const roof = (p: Plan, x0: number, x1: number, y: number, z0: number, z1: number, k: string, gable?: number) => {
  for (let i = 0; z0 + i <= z1 - i; i++) for (let x = x0; x <= x1; x++) {
    if (z0 + i === z1 - i) { p.put(x, y + i, z0 + i, slab(k)); continue }
    p.put(x, y + i, z0 + i, slope(k, S)).put(x, y + i, z1 - i, slope(k, N))
    if (gable && (x === x0 + 1 || x === x1 - 1)) for (let z = z0 + i + 1; z < z1 - i; z++) p.put(x, y + i, z, gable)
  }
}
const all: Kit[] = []
{ // The house of the first lesson.
  const p = new Plan().step('Piso de pedra', 'Stone floor').box(0, 0, 0, 6, 0, 5, m('ashlar'))
  p.step('Cantos e paredes', 'Corners and walls').walls(0, 1, 0, 6, 3, 5, m('plankwhite')); for (const [x, z] of [[0, 0], [6, 0], [0, 5], [6, 5]]) p.box(x!, 1, z!, x!, 3, z!, m('trunk'))
  p.cut(3, 1, 5, 3, 2, 5).cut(1, 2, 5).cut(5, 2, 5).cut(0, 2, 2, 0, 2, 3).cut(6, 2, 2, 6, 2, 3).cut(2, 2, 0, 4, 2, 0)
  p.step('Janelas', 'Windows').put(1, 2, 5, panel('glass', S)).put(5, 2, 5, panel('glass', S)).box(0, 2, 2, 0, 2, 3, panel('glass', O)).box(6, 2, 2, 6, 2, 3, panel('glass', E)).box(2, 2, 0, 4, 2, 0, panel('glass', N))
  p.step('Telhado', 'Roof'); roof(p, -1, 7, 4, -1, 6, 'claytile', m('plankwhite'))
  p.step('Luz e jardim', 'Light and garden').put(3, 4, 3, m('lamp')).put(3, 0, 6, slab('ashlar')).put(1, 1, 1, m('plankdark')).put(5, 1, 1, slab('clothred')).put(5, 1, 2, slab('clothred'))
  all.push(p.kit('house', { pt: 'Casinha', en: 'Small house' }, { about: { pt: 'Uma casa simples para aprender.', en: 'A simple house to learn with.' } }))
}
{
  const p = new Plan().step('Estacas na água', 'Posts in the water'); for (const x of [0, 4, 8, 11]) for (const z of [0, 4, 8]) p.box(x, 0, z, x, 3, z, post('trunk'))
  p.step('Plataforma', 'Deck').box(0, 4, 0, 11, 4, 8, m('plank')); for (let i = 0; i < 4; i++) p.put(5, 3 - i, 9 + i, stairs('plank', N)).put(6, 3 - i, 9 + i, stairs('plank', N)); p.put(5, 4, 9, slab('plank', true)).put(6, 4, 9, slab('plank', true)); p.box(5, 3, 9, 6, 3, 9, stairs('plank', N))
  p.step('Paredes de madeira', 'Wooden walls').walls(0, 5, 0, 7, 7, 6, m('plankblue')); for (const [x, z] of [[0, 0], [7, 0], [0, 6], [7, 6]]) p.box(x!, 5, z!, x!, 7, z!, m('trunk'))
  p.cut(5, 5, 6, 5, 6, 6).cut(2, 6, 6, 3, 6, 6).cut(7, 6, 2, 7, 6, 4).cut(2, 6, 0, 5, 6, 0).cut(0, 6, 2, 0, 6, 4)
  p.step('Varanda', 'Veranda').box(0, 5, 8, 4, 5, 8, rail('plankwhite', S)).box(7, 5, 8, 11, 5, 8, rail('plankwhite', S)).box(11, 5, 0, 11, 5, 7, rail('plankwhite', E)).box(8, 5, 0, 10, 5, 0, rail('plankwhite', N)); for (const [x, z] of [[11, 8], [11, 0], [0, 8]]) p.box(x!, 5, z!, x!, 7, z!, post('trunk'))
  p.step('Telhado de palha', 'Thatched roof'); roof(p, -1, 12, 8, -1, 9, 'thatch', m('plankblue'))
  p.step('Rede e lampião', 'Hammock and lamp').put(9, 7, 4, m('lamp')).put(9, 8, 4, post('trunk')).box(8, 5, 2, 10, 5, 2, slab('clothyellow')).put(3, 7, 3, m('lamp')).put(1, 5, 1, m('plankdark'))
  all.push(p.kit('stilts', { pt: 'Palafita', en: 'Stilt house' }, { place: { pt: 'Rio Amazonas, Brasil', en: 'Amazon River, Brazil' }, about: { pt: 'Casa alta para os meses de rio cheio.', en: 'A raised house for the months of high water.' }, lat: -3.32, lon: -60.6 }))
}
{
  const c = 5, p = new Plan().step('Base de rocha', 'Rock base').disc(c, 0, c, 5.4, m('cobble')).disc(c, 1, c, 4.5, m('cobble')).put(c, 1, 9, stairs('cobble', N)).put(c, 0, 10, stairs('cobble', N))
  p.step('Torre branca', 'White tower'); for (let y = 2; y < 17; y++) { const r = y < 8 ? 3.3 : 2.7; p.disc(c, y, c, r, y > 6 && y < 10 || y > 13 ? m('lacquer') : m('plaster'), r - 1.15) } p.cut(c, 2, 8, c, 3, 8)
  p.step('Escada e janelas', 'Stairs and windows'); for (let y = 2, i = 0; y < 17; y++, i++) { const q = [[c + 1, c - 1], [c + 1, c + 1], [c - 1, c + 1], [c - 1, c - 1]][i % 4]!; p.put(q[0]!, y, q[1]!, slab('plank', true)) } p.box(c, 2, c, c, 16, c, post('trunk')); for (const [y, z] of [[6, 8], [11, 7], [15, 7]]) p.cut(c, y!, z!).put(c, y!, z!, panel('glass', S))
  p.step('Varanda', 'Gallery').disc(c, 17, c, 4.3, m('ashlar')); for (let z = 1; z < 10; z++) for (let x = 1; x < 10; x++) { const d = Math.hypot(x - c, z - c); if (d <= 4.3 && d > 3.3) p.put(x, 18, z, rail('charcoal', Math.abs(x - c) > Math.abs(z - c) ? (x > c ? E : O) : z > c ? S : N)) }
  p.step('Lanterna', 'Lantern').disc(c, 18, c, 2.3, m('glass'), 1.3).disc(c, 19, c, 2.3, m('glass'), 1.3).disc(c, 20, c, 2.3, m('glass'), 1.3).box(c, 18, c, c, 20, c, m('lamp'))
  p.step('Cúpula', 'Dome').disc(c, 21, c, 2.9, m('copper')).disc(c, 22, c, 1.5, m('copper')).put(c, 23, c, m('copper')).put(c, 24, c, post('iron'))
  all.push(p.kit('lighthouse', { pt: 'Farol', en: 'Lighthouse' }, { place: { pt: 'Bretanha, França', en: 'Brittany, France' }, about: { pt: 'Guia os navios na entrada do canal.', en: 'It guides ships into the channel.' }, lat: 48.45, lon: -4.75 }))
}
{
  const p = new Plan().step('Pés de pedra', 'Stone feet'); for (const x of [2, 12]) p.box(x - 1, 0, 1, x + 1, 0, 3, slab('ashlar')).put(x, 0, 2, m('ashlar')).put(x, 0, 0, m('ashlar')).put(x, 0, 4, m('ashlar'))
  p.step('Colunas', 'Columns'); for (const x of [2, 12]) p.box(x, 1, 2, x, 9, 2, m('lacquer')).box(x, 1, 0, x, 3, 0, post('lacquer')).box(x, 1, 4, x, 3, 4, post('lacquer')).put(x, 3, 1, post('lacquer', 2)).put(x, 3, 3, post('lacquer', 2))
  p.step('Viga de baixo', 'Lower beam').box(0, 7, 2, 14, 7, 2, m('lacquer')).put(7, 8, 2, m('charcoal')).put(7, 9, 2, m('charcoal'))
  p.step('Viga de cima', 'Upper beam').box(0, 10, 2, 14, 10, 2, m('lacquer')).box(0, 11, 1, 14, 11, 3, slab('lacquer')).put(-1, 10, 2, stairs('lacquer', O, true)).put(15, 10, 2, stairs('lacquer', E, true)).box(-1, 11, 1, -1, 11, 3, m('charcoal')).box(15, 11, 1, 15, 11, 3, m('charcoal'))
  p.step('Telhado escuro', 'Dark roof'); for (let x = 0; x < 15; x++) p.put(x, 12, 1, slope('charcoal', S)).put(x, 12, 2, m('charcoal')).put(x, 12, 3, slope('charcoal', N)); for (const [x, t] of [[-1, O], [15, E], [-2, O], [16, E]] as const) p.box(x, 12, 1, x, 12, 3, Math.abs(x - 7) > 8 ? stairs('charcoal', t) : m('charcoal'))
  p.step('Lanternas', 'Lanterns').put(4, 6, 2, m('paper')).put(10, 6, 2, m('paper'))
  all.push(p.kit('torii', { pt: 'Portal torii', en: 'Torii gate' }, { place: { pt: 'Mar interior, Japão', en: 'Inland Sea, Japan' }, about: { pt: 'Marca a entrada de um lugar sagrado.', en: 'It marks the way into a sacred place.' }, lat: 34.3, lon: 132.35 }))
}
{
  const c = 7, p = new Plan().step('Base de tijolo', 'Brick base'); for (let y = 0; y < 5; y++) p.disc(c, y, c, 4.4, m('brick'), 3.3); p.disc(c, 0, c, 3.4, m('plank')).cut(c, 1, 11, c, 2, 11).put(c, 0, 12, slab('ashlar'))
  p.step('Varanda', 'Stage').disc(c, 5, c, 5.6, m('plank')); for (let z = 0; z < 15; z++) for (let x = 0; x < 15; x++) { const d = Math.hypot(x - c, z - c); if (d <= 5.6 && d > 4.7) p.put(x, 6, z, rail('plankwhite', Math.abs(x - c) > Math.abs(z - c) ? (x > c ? E : O) : z > c ? S : N)) }
  p.step('Corpo de palha', 'Thatched body'); for (let y = 6; y < 13; y++) { const r = y < 9 ? 3.6 : y < 11 ? 3.2 : 2.9; p.disc(c, y, c, r, m('thatch'), r - 1.15) } p.cut(c, 6, 10, c, 7, 10).cut(c, 10, 10).put(c, 10, 10, m('glass')).cut(4, 8, c).put(4, 8, c, panel('glass', O)).put(10, 8, c, panel('glass', E))
  p.step('Chapéu', 'Cap').box(4, 13, 4, 10, 13, 10, m('plankdark')); for (let i = 0; i < 3; i++) for (let z = 4; z < 11; z++) { p.put(4 + i, 14 + i, z, slope('thatch', E)).put(10 - i, 14 + i, z, slope('thatch', O)); for (let x = 5 + i; x < 10 - i; x++) if (z === 4 || z === 10) p.put(x, 14 + i, z, m('plankdark')) } p.box(7, 17, 4, 7, 17, 10, slab('thatch'))
  p.step('Eixo e braços', 'Axle and arms').put(c, 14, 11, m('trunk')).put(c, 14, 12, m('trunk')); for (let i = 1; i < 10; i++) p.put(c, 14 + i, 12, post('plankdark')).put(c, 14 - i, 12, post('plankdark')).put(c + i, 14, 12, post('plankdark', 1)).put(c - i, 14, 12, post('plankdark', 1))
  p.step('Velas de pano', 'Cloth sails'); for (let i = 3; i < 10; i++) p.put(c + 1, 14 + i, 12, panel('plankwhite', N)).put(c - 1, 14 - i, 12, panel('plankwhite', N)).put(c + i, 13, 12, panel('plankwhite', N)).put(c - i, 15, 12, panel('plankwhite', N)); p.put(c, 4, c, m('lamp')).put(c, 12, c, m('lamp'))
  all.push(p.kit('windmill', { pt: 'Moinho de vento', en: 'Windmill' }, { place: { pt: 'Holanda, Países Baixos', en: 'Holland, Netherlands' }, about: { pt: 'Tira água das terras baixas.', en: 'It pumps water from the low land.' }, lat: 51.88, lon: 4.75 }))
}
{
  const n = 23, mid = 11, p = new Plan(), deck = (x: number) => Math.round(5.6 - ((x - mid) / mid) ** 2 * 4.6)
  p.step('Apoios', 'Supports'); for (const x of [0, 1, 2, n - 3, n - 2, n - 1]) p.box(x, 0, 0, x, Math.max(0, deck(x) - 1), 4, m('cobble'))
  p.step('Arco', 'Arch'); for (let x = 3; x < n - 3; x++) { const under = Math.floor(5 * Math.sqrt(Math.max(0, 1 - ((x - mid) / 8.6) ** 2)) - 0.6); for (let y = Math.max(0, under); y < deck(x); y++) p.box(x, y, 0, x, y, 4, m(y === under ? 'limestone' : 'ashlar')) }
  p.step('Caminho', 'Path'); for (let x = 0; x < n; x++) { const y = deck(x), up = deck(Math.min(n - 1, x + 1)) > y ? E : deck(Math.max(0, x - 1)) > y ? O : -1; p.box(x, y, 1, x, y, 3, m('ashlar')).box(x, y, 0, x, y, 0, m('ashlar')).box(x, y, 4, x, y, 4, m('ashlar')); if (up >= 0) p.box(x, y + 1, 1, x, y + 1, 3, stairs('ashlar', up)) }
  p.step('Muretas', 'Low walls'); for (let x = 0; x < n; x++) for (const z of [0, 4]) p.put(x, deck(x) + 1, z, m('limestone'))
  p.step('Lampiões', 'Lamps'); for (const x of [1, mid, n - 2]) for (const z of [0, 4]) p.put(x, deck(x) + 2, z, post('iron')).put(x, deck(x) + 3, z, m('lamp'))
  all.push(p.kit('bridge', { pt: 'Ponte de pedra', en: 'Stone bridge' }, { place: { pt: 'Rio Douro, Portugal', en: 'Douro River, Portugal' }, about: { pt: 'Um arco só, de margem a margem.', en: 'One single arch from bank to bank.' }, lat: 41.15, lon: -7.8 }))
}
{
  const p = new Plan().step('Degraus', 'Steps').box(0, 0, 0, 12, 0, 18, m('limestone')).box(1, 1, 1, 11, 1, 17, m('marble')); p.box(4, 0, 19, 8, 0, 19, stairs('limestone', N)).box(4, 1, 18, 8, 1, 18, stairs('marble', N))
  p.step('Colunas', 'Columns'); const col = (x: number, z: number) => p.put(x, 2, z, m('marble')).box(x, 3, z, x, 6, z, post('marble')).put(x, 7, z, m('marble')); for (const x of [2, 4, 8, 10]) { col(x, 2); col(x, 16) } for (let z = 4; z < 16; z += 2) { col(2, z); col(10, z) }
  p.step('Sala', 'Inner room').walls(4, 2, 5, 8, 7, 13, m('ochre')).cut(6, 2, 13, 6, 5, 13).put(6, 2, 7, m('limestone')).put(6, 3, 7, m('lamp'))
  p.step('Viga e friso', 'Beam and frieze').box(1, 8, 1, 11, 8, 17, m('marble')).box(3, 8, 3, 9, 8, 15, m('plank')); for (let x = 1; x < 12; x++) for (const z of [1, 17]) p.put(x, 9, z, x % 2 ? m('azure') : m('marble')); for (let z = 2; z < 17; z++) for (const x of [1, 11]) p.put(x, 9, z, z % 2 ? m('azure') : m('marble'))
  p.step('Telhado', 'Roof'); for (let i = 0; i < 6; i++) for (let z = 0; z < 19; z++) { p.put(i, 10 + (i >> 1), z, i % 2 ? slab('claytile', true) : slab('claytile')).put(12 - i, 10 + (i >> 1), z, i % 2 ? slab('claytile', true) : slab('claytile')); if (z === 1 || z === 17) for (let y = 10; y < 10 + (i >> 1); y++) p.put(i, y, z, m('marble')).put(12 - i, y, z, m('marble')) } for (let z = 0; z < 19; z++) p.put(6, 13, z, slab('claytile')); for (const z of [1, 17]) p.box(6, 10, z, 6, 12, z, m('marble')).put(6, 11, z, m('azure'))
  all.push(p.kit('temple', { pt: 'Pequeno templo', en: 'Small temple' }, { place: { pt: 'Ática, Grécia', en: 'Attica, Greece' }, about: { pt: 'Colunas de mármore viradas para o mar.', en: 'Marble columns that look to the sea.' }, lat: 37.85, lon: 23.9 }))
}
{
  const c = 5, p = new Plan().step('Piso', 'Floor').disc(c, 0, c, 5.3, m('plank')).disc(c, 0, c, 2.3, m('clothred'))
  p.step('Parede de feltro', 'Felt wall'); for (let y = 1; y < 4; y++) p.disc(c, y, c, 5.3, y === 3 ? m('clothblue') : m('felt'), 4.3); p.cut(c, 1, 10, c, 2, 10)
  p.step('Porta', 'Door').put(c, 1, 10, panel('lacquer', S)).put(c, 2, 10, panel('lacquer', S)).put(c - 1, 1, 10, m('lacquer')).put(c - 1, 2, 10, m('lacquer')).put(c + 1, 1, 10, m('lacquer')).put(c + 1, 2, 10, m('lacquer')).put(c, 0, 11, slab('plank'))
  p.step('Teto redondo', 'Round roof').disc(c, 4, c, 5.3, m('felt'), 3.4).disc(c, 5, c, 3.7, m('felt'), 1.6).disc(c, 6, c, 1.8, slab('clothblue'), 0.5)
  p.step('Fogão e chaminé', 'Stove and chimney').put(c, 1, c, m('iron')).box(c, 2, c, c, 7, c, post('iron')).put(c - 3, 1, c, slab('clothyellow')).put(c - 3, 1, c + 1, slab('clothyellow')).put(c + 3, 1, c, slab('clothyellow')).put(c + 3, 1, c - 1, slab('clothyellow')).put(c, 1, c - 3, m('lamp'))
  all.push(p.kit('yurt', { pt: 'Iurta', en: 'Yurt' }, { place: { pt: 'Estepe da Mongólia', en: 'Mongolian steppe' }, about: { pt: 'Casa redonda que viaja com a família.', en: 'A round home that travels with the family.' }, lat: 46.8, lon: 103.5 }))
}
{
  const p = new Plan().step('Muros grossos', 'Thick walls').walls(0, 0, 0, 10, 5, 8, m('adobe')).cut(4, 0, 8, 6, 2, 8).put(4, 3, 8, m('adobe')); for (const [x, z] of [[0, 0], [10, 0], [0, 8], [10, 8], [3, 8], [7, 8]]) p.box(x!, 0, z!, x!, 7, z!, m('adobe'))
  p.step('Torre', 'Tower').walls(3, 6, 2, 7, 13, 6, m('adobe')).box(0, 5, 0, 10, 5, 8, m('adobe')).cut(5, 10, 6, 5, 11, 6).cut(5, 6, 6, 5, 7, 6).cut(3, 10, 4, 3, 11, 4).cut(7, 10, 4, 7, 11, 4)
  p.step('Vigas de madeira', 'Wooden beams'); for (const y of [8, 12]) { for (const x of [4, 6]) p.put(x, y, 7, post('trunk', 2)).put(x, y, 1, post('trunk', 2)); for (const z of [3, 5]) p.put(2, y, z, post('trunk', 1)).put(8, y, z, post('trunk', 1)) } for (const x of [1, 3, 7, 9]) p.put(x, 4, 9, post('trunk', 2))
  p.step('Pontas', 'Points'); for (const x of [0, 2, 4, 6, 8, 10]) for (const z of [0, 8]) p.put(x, 6, z, m('adobe')).put(x, 7, z, post('adobe')); for (const z of [2, 4, 6]) for (const x of [0, 10]) p.put(x, 6, z, post('adobe')); p.box(3, 14, 2, 7, 14, 6, m('adobe')); for (const [x, z] of [[3, 2], [7, 2], [3, 6], [7, 6]]) p.put(x!, 15, z!, m('adobe')).put(x!, 16, z!, post('adobe')); p.box(5, 15, 4, 5, 17, 4, post('adobe'))
  p.step('Porta e luz', 'Door and light').put(4, 0, 8, m('plankdark')).put(6, 0, 8, m('plankdark')).put(4, 1, 8, m('plankdark')).put(6, 1, 8, m('plankdark')).put(5, 2, 8, stairs('plankdark', S, true)).put(4, 2, 8, m('plankdark')).put(6, 2, 8, m('plankdark')).put(5, 4, 4, m('lamp')).put(5, 9, 4, m('lamp')).box(3, 8, 2, 7, 8, 2, m('adobe'))
  all.push(p.kit('adobe', { pt: 'Torre de barro', en: 'Mud tower' }, { place: { pt: 'Rio Níger, Mali', en: 'Niger River, Mali' }, about: { pt: 'As vigas servem de escada para o reparo anual.', en: 'The beams are a ladder for the yearly repair.' }, lat: 13.95, lon: -4.6 }))
}
export const KITS: readonly Kit[] = all
