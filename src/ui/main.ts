import '@fontsource/encode-sans-semi-condensed/latin-400.css'
import '@fontsource/encode-sans-semi-condensed/latin-600.css'
import { createApp } from 'vue'
import places from '../data/places.json'
import { Places, type Place } from '../game/places.ts'
import { Earth } from '../world/earth.ts'
import App from './App.vue'
import { arrive } from './arrive.ts'
import { paintEarth } from './globe.ts'
import { Session, t, ui } from './session.ts'
import './style.css'
const root = document.getElementById('app')!, early = (window as unknown as { early: { lon: number; on: boolean } }).early
const boot = (text: string) => { const d = document.createElement('div'), h = document.createElement('h1'), p = document.createElement('p'); d.className = 'boot'; h.textContent = 'Orbe'; p.textContent = text; d.append(h, p); root.replaceChildren(d) }
async function start() {
  const canvas = document.createElement('canvas'); canvas.id = 'world'; document.body.prepend(canvas)
  if (!document.createElement('canvas').getContext('webgl2')) { early.on = false; boot(t('noGl')); return }
  // The menu works at once. What needs the Earth waits until its data is here.
  const rivers = places.rivers as [number, number[]][], s = new Session(canvas, new Places(places.places as Place[])), data = arrive(v => { ui.arrived = Math.min(0.99, v) }); await s.open()
  early.on = false; root.replaceChildren(); createApp(App, { s, early: document.getElementById('picture'), lon: early.lon }).mount(root)
  // For tests and curious players in the browser console.
  Object.assign(window, { orbe: s })
  const grid = await data; s.arrive(new Earth(grid, rivers), rivers); s.picture.value = paintEarth(grid); document.getElementById('picture')?.remove()
}
start().catch(e => { console.error(e); early.on = false; if (ui.arrived < 1 && document.querySelector('.map')) ui.broken = true; else boot(String(e)) })
