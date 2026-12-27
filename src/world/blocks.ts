/** A block is one 16-bit number: material (7 bits), shape (4 bits), turn (3 bits). 0 is air. */
export const enum Shape { cube, slab, stairs, slope, pillar, panel, rail, plant }
export const SHAPES = ['cube', 'slab', 'stairs', 'slope', 'pillar', 'panel', 'rail'] as const
export const block = (mat: number, shape = 0, turn = 0) => mat | shape << 7 | turn << 11
export const matOf = (b: number) => b & 127
export const shapeOf = (b: number) => (b >> 7) & 15
export const turnOf = (b: number) => (b >> 11) & 7

export type Material = {
  id: number; key: string; pt: string; en: string
  /** Colour and drawing of the painted block. `top` and `under` are other materials' drawings, by key. */
  color: number; draw: string; second?: number; side?: string
  group: 'ground' | 'stone' | 'wood' | 'wall' | 'roof' | 'light' | 'green' | 'plant'
  clear?: boolean; light?: number; hidden?: boolean
}
const L: Material[] = []
const m = (id: number, key: string, pt: string, en: string, group: Material['group'], color: number, draw: string, more: Partial<Material> = {}) => { L.push({ id, key, pt, en, group, color, draw, ...more }) }
m(1, 'rock', 'Rocha', 'Rock', 'stone', 0x8b8a86, 'strata'); m(2, 'basalt', 'Basalto', 'Basalt', 'stone', 0x4c4e55, 'strata'); m(3, 'limestone', 'Calcário', 'Limestone', 'stone', 0xcfc4a8, 'strata'); m(4, 'redrock', 'Arenito', 'Sandstone', 'stone', 0xb4683f, 'strata')
m(5, 'soil', 'Terra', 'Soil', 'ground', 0x7a5638, 'crumbs'); m(6, 'laterite', 'Terra roxa', 'Red earth', 'ground', 0xa9633f, 'crumbs')
m(7, 'meadow', 'Campo', 'Meadow', 'ground', 0x8aa056, 'grass', { side: 'soil' }); m(8, 'savanna', 'Savana', 'Savanna', 'ground', 0xc2ab5e, 'grass', { side: 'laterite' }); m(9, 'steppe', 'Estepe', 'Steppe', 'ground', 0xb4ad76, 'grass', { side: 'soil' })
m(10, 'moss', 'Musgo', 'Moss', 'ground', 0x989a70, 'grass', { side: 'soil' }); m(11, 'needles', 'Folhas secas', 'Forest floor', 'ground', 0x7f8151, 'grass', { side: 'soil' }); m(17, 'jungle', 'Mata', 'Jungle floor', 'ground', 0x668a4a, 'grass', { side: 'laterite' })
m(12, 'sand', 'Areia', 'Sand', 'ground', 0xe6d09a, 'dunes'); m(13, 'redsand', 'Areia vermelha', 'Red sand', 'ground', 0xcb7a45, 'dunes'); m(14, 'gravel', 'Cascalho', 'Gravel', 'ground', 0x97928a, 'pebbles')
m(15, 'snow', 'Neve', 'Snow', 'ground', 0xf2f5f8, 'soft'); m(16, 'ice', 'Gelo', 'Ice', 'ground', 0xa9d2e6, 'cracks'); m(18, 'water', 'Água', 'Water', 'ground', 0x2f7f9c, 'soft', { clear: true })
m(19, 'trunk', 'Tronco', 'Trunk', 'wood', 0x7b5a3c, 'bark', { side: 'rings' }); m(20, 'pine', 'Tronco de pinho', 'Pine trunk', 'wood', 0x5f4634, 'bark', { side: 'rings' }); m(21, 'birch', 'Tronco claro', 'Pale trunk', 'wood', 0xd9d3c3, 'birch', { side: 'rings' }); m(22, 'palm', 'Tronco de palmeira', 'Palm trunk', 'wood', 0xa58a62, 'bands', { side: 'rings' })
m(24, 'canopy', 'Folhas da mata', 'Jungle leaves', 'green', 0x47754a, 'leaves'); m(25, 'leaves', 'Folhas', 'Leaves', 'green', 0x789a55, 'leaves'); m(26, 'spruce', 'Folhas de pinho', 'Pine needles', 'green', 0x48695a, 'fir'); m(27, 'olive', 'Folhas secas do sertão', 'Dry leaves', 'green', 0x9aa060, 'leaves')
m(28, 'frond', 'Folhas de palmeira', 'Palm leaves', 'green', 0x84a55a, 'fir'); m(29, 'blossom', 'Cerejeira', 'Blossom', 'green', 0xf0b3c6, 'leaves'); m(30, 'frosted', 'Pinho com neve', 'Snowy needles', 'green', 0xdbe6ea, 'fir'); m(31, 'cactus', 'Cacto', 'Cactus', 'green', 0x5f8f4f, 'ribs'); m(34, 'autumn', 'Folhas de outono', 'Autumn leaves', 'green', 0xd08a35, 'leaves'); m(70, 'hedge', 'Cerca viva', 'Hedge', 'green', 0x4a7a3a, 'leaves')
m(32, 'coral', 'Coral rosa', 'Pink coral', 'green', 0xe58a86, 'cells'); m(33, 'coral2', 'Coral amarelo', 'Yellow coral', 'green', 0xe3b457, 'cells')
m(40, 'plank', 'Tábua clara', 'Light plank', 'wood', 0xd0a46c, 'planks'); m(41, 'plankdark', 'Tábua escura', 'Dark plank', 'wood', 0x6e4a33, 'planks'); m(42, 'lacquer', 'Madeira vermelha', 'Red wood', 'wood', 0xc8402f, 'planks'); m(43, 'plankblue', 'Madeira azul', 'Blue wood', 'wood', 0x5e8fa8, 'planks'); m(39, 'plankwhite', 'Madeira branca', 'White wood', 'wood', 0xece7da, 'planks')
m(44, 'brick', 'Tijolo', 'Brick', 'wall', 0xb0583f, 'bricks'); m(45, 'adobe', 'Adobe', 'Adobe', 'wall', 0xc79a66, 'bricks'); m(46, 'ashlar', 'Pedra cortada', 'Cut stone', 'stone', 0xa5a39b, 'blocks'); m(47, 'marble', 'Mármore', 'Marble', 'stone', 0xefebe2, 'veins'); m(48, 'cobble', 'Pedra bruta', 'Rubble', 'stone', 0x868279, 'pebbles')
m(49, 'plaster', 'Reboco branco', 'White plaster', 'wall', 0xf0ead9, 'soft'); m(50, 'ochre', 'Reboco ocre', 'Ochre plaster', 'wall', 0xdca54b, 'soft'); m(51, 'terracotta', 'Reboco terracota', 'Terracotta', 'wall', 0xc56d49, 'soft'); m(52, 'azure', 'Reboco azul', 'Blue plaster', 'wall', 0x4f86b8, 'soft'); m(53, 'sage', 'Reboco verde', 'Green plaster', 'wall', 0x85a883, 'soft'); m(54, 'rose', 'Reboco rosa', 'Pink plaster', 'wall', 0xe2a19a, 'soft'); m(55, 'charcoal', 'Reboco preto', 'Black plaster', 'wall', 0x34383d, 'soft'); m(69, 'azulejo', 'Azulejo', 'Painted tile', 'wall', 0xf3f1ea, 'azulejo', { second: 0x2c5f9e })
m(56, 'claytile', 'Telha de barro', 'Clay tiles', 'roof', 0xc26a42, 'scales'); m(57, 'slate', 'Telha escura', 'Slate tiles', 'roof', 0x555f6b, 'scales'); m(58, 'thatch', 'Palha', 'Thatch', 'roof', 0xc9ab63, 'thatch'); m(64, 'copper', 'Cobre velho', 'Old copper', 'roof', 0x69a894, 'panels'); m(65, 'iron', 'Metal', 'Metal', 'roof', 0x8d959b, 'panels')
m(66, 'clothred', 'Tecido vermelho', 'Red cloth', 'roof', 0xc4394b, 'weave'); m(67, 'clothyellow', 'Tecido amarelo', 'Yellow cloth', 'roof', 0xe8bd4a, 'weave'); m(68, 'clothblue', 'Tecido índigo', 'Indigo cloth', 'roof', 0x3b4c86, 'weave'); m(71, 'felt', 'Feltro', 'Felt', 'roof', 0xe9e0cd, 'weave')
m(59, 'glass', 'Vidro', 'Glass', 'light', 0xd6ecf0, 'glass', { clear: true }); m(60, 'glassamber', 'Vidro âmbar', 'Amber glass', 'light', 0xf0b04a, 'glass', { clear: true }); m(61, 'glassblue', 'Vidro azul', 'Blue glass', 'light', 0x5a9fd6, 'glass', { clear: true })
m(62, 'lamp', 'Lampião', 'Lamp', 'light', 0xffd27a, 'lamp', { light: 1 }); m(63, 'paper', 'Lanterna de papel', 'Paper lantern', 'light', 0xffe9c4, 'paper', { light: 0.8 })
m(80, 'tuft', 'Capim', 'Grass tuft', 'plant', 0x98b061, 'tuft', { clear: true }); m(81, 'drytuft', 'Capim seco', 'Dry tuft', 'plant', 0xd2bb72, 'tuft', { clear: true }); m(82, 'poppy', 'Flor vermelha', 'Red flower', 'plant', 0xd8473c, 'flower', { clear: true }); m(83, 'daisy', 'Flor amarela', 'Yellow flower', 'plant', 0xf2ca45, 'flower', { clear: true })
m(84, 'fern', 'Samambaia', 'Fern', 'plant', 0x64905a, 'fern', { clear: true }); m(85, 'twigs', 'Arbusto seco', 'Dry bush', 'plant', 0x94714b, 'twigs', { clear: true }); m(86, 'reeds', 'Junco', 'Reeds', 'plant', 0x9aa65a, 'reeds', { clear: true }); m(87, 'kelp', 'Alga', 'Seaweed', 'plant', 0x4d7f4e, 'reeds', { clear: true }); m(88, 'violet', 'Flor roxa', 'Purple flower', 'plant', 0x9563b8, 'flower', { clear: true })
export const MATERIALS: readonly Material[] = L
const byId: (Material | undefined)[] = []; for (const x of L) byId[x.id] = x
export const material = (id: number) => byId[id]
export const M = Object.fromEntries(L.map(x => [x.key, x.id])) as Record<string, number>
export const WATER = 18
const CLEAR = new Uint8Array(128), LIGHT = new Float32Array(128), PLANT = new Uint8Array(128)
for (const x of L) { CLEAR[x.id] = x.clear ? 1 : 0; LIGHT[x.id] = x.light ?? 0; PLANT[x.id] = x.group === 'plant' ? 1 : 0 }
export const isPlant = (b: number) => PLANT[b & 127] === 1
export const isGreen = (b: number) => byId[b & 127]?.group === 'green'
export const lightOf = (b: number) => LIGHT[b & 127]!
/** A full opaque cube hides the faces that touch it. */
export const opaque = (b: number) => b !== 0 && (b & 0x780) === 0 && CLEAR[b & 127] === 0
/** What is left when this block goes: seaweed leaves water behind. */
export const restOf = (b: number) => (b & 127) === M.kelp ? WATER : 0
export const isWater = (b: number) => (b & 127) === WATER

export type Box = [x0: number, y0: number, z0: number, x1: number, y1: number, z1: number]
/** Turn 0 to 3 is the side of the high part or the panel: north, east, south, west. Turn 4 to 7 is the same upside down. For pillars: 0 upright, 1 along x, 2 along z. */
const turnBox = ([a, b, c, d, e, f]: Box, n: number): Box => { for (let k = 0; k < n; k++) [a, c, d, f] = [16 - f, a, 16 - c, d]; return [a, b, c, d, e, f] }
const build = (shape: number, turn: number): Box[] => {
  const side = turn & 3, flip = turn > 3
  let out: Box[] = [[0, 0, 0, 16, 16, 16]]
  if (shape === Shape.slab) out = [[0, 0, 0, 16, 8, 16]]
  else if (shape === Shape.stairs) out = [[0, 0, 0, 16, 8, 16], turnBox([0, 8, 0, 16, 16, 8], side)]
  else if (shape === Shape.slope) out = [0, 1, 2, 3].map(k => turnBox([0, k * 4, 0, 16, k * 4 + 4, 14 - k * 4], side))
  else if (shape === Shape.pillar) return [turn === 1 ? [0, 4, 4, 16, 12, 12] : turn === 2 ? [4, 4, 0, 12, 12, 16] : [4, 0, 4, 12, 16, 12]]
  else if (shape === Shape.panel) out = [turnBox([0, 0, 0, 16, 16, 4], side)]
  else if (shape === Shape.rail) out = [turnBox([0, 0, 0, 3, 14, 3], side), turnBox([13, 0, 0, 16, 14, 3], side), turnBox([0, 11, 0, 16, 14, 3], side), turnBox([0, 4, 0, 16, 7, 3], side)]
  else if (shape === Shape.plant) return [[3, 0, 3, 13, 12, 13]]
  return flip ? out.map(([a, b, c, d, e, f]) => [a, 16 - e, c, d, 16 - b, f] as Box) : out
}
const BOXES: Box[][] = Array.from({ length: 128 }, (_, k) => build(k & 15, k >> 4))
/** Parts of a block in sixteenths, for touching and drawing. */
export const boxesOf = (b: number): Box[] => BOXES[shapeOf(b) | turnOf(b) << 4]!
export const solid = (b: number) => b !== 0 && !isWater(b) && !isPlant(b)

/** Only a pillar has fewer turns than the others. */
export const validTurn = (shape: number, turn: number) => turn >= 0 && turn <= (shape === Shape.pillar ? 2 : 7)
/** The same block after a quarter turn to the right, seen from above. */
export function turned(b: number, quarters = 1): number {
  const s = shapeOf(b), t = turnOf(b); quarters &= 3
  if (s === Shape.cube || s === Shape.slab || s === Shape.plant) return b
  if (s === Shape.pillar) return t === 0 || t > 2 || !(quarters & 1) ? b : block(matOf(b), s, 3 - t)
  return block(matOf(b), s, (t & 4) | (t + quarters & 3))
}
/** The same block in a mirror that swaps west and east. */
export function mirrored(b: number): number {
  const s = shapeOf(b), t = turnOf(b)
  return (s === Shape.stairs || s === Shape.slope || s === Shape.panel || s === Shape.rail) && t & 1 ? block(matOf(b), s, t ^ 2) : b
}
