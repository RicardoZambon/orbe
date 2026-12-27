import '@fontsource/encode-sans-semi-condensed/latin-400.css'
import '@fontsource/encode-sans-semi-condensed/latin-600.css'
import { createApp } from 'vue'
import data from '../data/earth.bin?inline'
import places from '../data/places.json'
import { Places, type Place } from '../game/places.ts'
import { Earth, gunzip } from '../world/earth.ts'
import App from './App.vue'
import { paintEarth } from './globe.ts'
import { Session, t } from './session.ts'
import './style.css'
const root = document.getElementById('app')!
const boot = (text: string) => { const d = document.createElement('div'), h = document.createElement('h1'), p = document.createElement('p'); d.className = 'boot'; h.textContent = 'Orbe'; p.textContent = text; d.append(h, p); root.replaceChildren(d) }
async function start() {
  boot(t('loading')); await new Promise(r => setTimeout(r, 30))
  const canvas = document.createElement('canvas'); canvas.id = 'world'; document.body.prepend(canvas)
  if (!document.createElement('canvas').getContext('webgl2')) { boot(t('noGl')); return }
  const raw = await gunzip(Uint8Array.from(atob(data.slice(data.indexOf(',') + 1)), c => c.charCodeAt(0))), rivers = places.rivers as [number, number[]][], earth = new Earth(raw, rivers)
  const s = new Session(canvas, earth, raw, rivers, new Places(places.places as Place[])); await s.open(); root.replaceChildren(); createApp(App, { s, picture: paintEarth(earth) }).mount(root)
  // For tests and curious players in the browser console.
  Object.assign(window, { orbe: s })
}
start().catch(e => { console.error(e); boot(String(e)) })
