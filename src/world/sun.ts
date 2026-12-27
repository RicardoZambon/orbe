import { latOf, lonOf } from './geo.ts'
export type Vec = [x: number, y: number, z: number]
/** Direction to the sun. x is east, y is up, z is south. `hour` is the hour at longitude 0, `day` the day of the year. */
export function sunAt(x: number, z: number, hour: number, day: number): Vec {
  const lat = latOf(z) * Math.PI / 180, dec = -23.44 * Math.PI / 180 * Math.cos((day + 10) / 365 * 2 * Math.PI), h = (localHour(x, hour) - 12) / 12 * Math.PI
  return [-Math.cos(dec) * Math.sin(h), Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(h), -(Math.cos(lat) * Math.sin(dec) - Math.sin(lat) * Math.cos(dec) * Math.cos(h))]
}
export const localHour = (x: number, hour: number) => (((hour + lonOf(x) / 15) % 24) + 24) % 24
/** The hour at longitude 0 that gives this local hour. */
export const hourFor = (x: number, local: number) => (((local - lonOf(x) / 15) % 24) + 24) % 24
