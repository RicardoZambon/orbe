/** The Earth in blocks: size of the world, projection and height scale. x grows to the east and joins at the edge, z grows to the south. */
export const W = 16384, H = 12032, TOP = 256, SEA = 62
/** Miller projection: blocks for one radian at the equator. */
const R = W / (2 * Math.PI)
export const wrapX = (x: number) => ((x % W) + W) % W
/** Shortest way from b to a around the world. */
export const deltaX = (a: number, b: number) => { const d = wrapX(a - b); return d > W / 2 ? d - W : d }
export const xOf = (lon: number) => wrapX((lon / 360 + 0.5) * W)
export const zOf = (lat: number) => H / 2 - R * 1.25 * Math.log(Math.tan(Math.PI / 4 + 0.4 * lat * Math.PI / 180))
export const lonOf = (x: number) => (wrapX(x) / W - 0.5) * 360
export const latOf = (z: number) => Math.max(-90, Math.min(90, 2.5 * (Math.atan(Math.exp(0.8 * (H / 2 - z) / R)) - Math.PI / 4) * 180 / Math.PI))
/** Metres above the sea to blocks above the sea. Heights are exaggerated, low land a little more. */
export const blocksOf = (m: number) => m >= 0 ? 1 + 21 * Math.pow(m / 1000, 0.95) : -Math.min(54, 1.5 + 14 * Math.pow(-m / 1000, 0.7))
export const metresOf = (b: number) => b >= 1 ? 1000 * Math.pow((b - 1) / 21, 1 / 0.95) : b > -1.5 ? 0 : -1000 * Math.pow((-b - 1.5) / 14, 1 / 0.7)
/** The data grid: cells of 0.1 degree. */
export const GW = 3600, GH = 1800
