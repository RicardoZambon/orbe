import data from '../data/earth.bin?inline'
import places from '../data/places.json'
import { blockTextures } from '../render/textures.ts'
import { View, QUALITY } from '../render/view.ts'
import { Stream } from '../render/stream.ts'
import { World } from '../world/store.ts'
import { Player } from '../game/player.ts'
import { Earth, gunzip, newColumn, xOf, zOf } from '../world/earth.ts'
import { hourFor, sunAt } from '../world/sun.ts'
const raw = await gunzip(Uint8Array.from(atob(data.slice(data.indexOf(',') + 1)), c => c.charCodeAt(0)))
const canvas = document.createElement('canvas'); canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%'; document.body.append(canvas); document.body.style.margin = '0'
const rivers = places.rivers as [number, number[]][], earth = new Earth(raw, rivers), world = new World(), stream = new Stream(world, 4, raw, rivers), view = new View(canvas, world, stream, blockTextures(8)); view.setQuality(QUALITY.medium)
const p = new Player(), c = newColumn(); let hour = 0
const go = (lat: number, lon: number, up = 30, yaw = 0, pitch = -0.25, h = 9) => { stream.clear(); p.x = xOf(lon); p.z = zOf(lat); earth.column(Math.floor(p.x), Math.floor(p.z), c); p.y = Math.max(c.y, c.w) + up; p.yaw = yaw; p.pitch = pitch; hour = hourFor(p.x, h) }
go(-22.95, -43.1)
let t = performance.now()
const tick = () => { const n = performance.now(), dt = (n - t) / 1000; t = n; p.update(world, { ahead: 0, side: 0, up: 0, run: false }, dt); stream.update(p.x, p.z); view.frame({ x: p.x, y: p.eyeY, z: p.z, yaw: p.yaw, pitch: p.pitch }, dt, sunAt(p.x, p.z, hour, 90), { cover: 0.3, rain: 0, snow: 0, dust: 0 }, false) }
const loop = () => { tick(); requestAnimationFrame(loop) }; loop()
Object.assign(window, { orbe: { p, go, view, stream, world, earth, tick } })
