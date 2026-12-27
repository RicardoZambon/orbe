import { readFileSync } from 'node:fs'
import vue from '@vitejs/plugin-vue'
import type { Plugin } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { defineConfig } from 'vitest/config'

const PART = 24576
/** Puts the data of the Earth at the end of the page, in small parts. The game starts before they are all here. */
const earthAtEnd = (): Plugin => ({
  name: 'earth-at-end', enforce: 'post',
  transformIndexHtml: () => {
    const b = readFileSync('src/data/earth.bin'), n = Math.ceil(b.length / PART)
    return Array.from({ length: n + 1 }, (_, i) => ({ tag: 'script', attrs: { type: 'text/plain', id: `earth${i}`, ...(i ? {} : { 'data-parts': String(n), 'data-size': String(b.length) }) }, children: b.subarray(i * PART, (i + 1) * PART).toString('base64'), injectTo: 'body' as const }))
  },
})
/** Order of the final page: first the small globe, then styles and game, then the data. */
const order = (): Plugin => ({
  name: 'order', enforce: 'post',
  generateBundle: { order: 'post', handler(_, bundle) {
    for (const f of Object.values(bundle)) if (f.type === 'asset' && f.fileName.endsWith('.html')) {
      let html = String(f.source); const moved: string[] = [], take = (r: RegExp) => { html = html.replace(r, m => { moved.push(m); return '' }) }
      take(/<style rel="stylesheet"[\s\S]*?<\/style>/g); take(/<script type="module"[\s\S]*?<\/script>/g)
      if (moved.length < 2 || !html.includes('<script type="text/plain" id="earth0"')) throw new Error('The page has another shape than expected.')
      const code = moved.join('').replace('<script type="module"', '<script type="module" async'), at = html.indexOf('<script type="text/plain" id="earth0"'); f.source = html.slice(0, at) + code + '\n' + html.slice(at)
    }
  } },
})
export default defineConfig({
  plugins: [vue(), earthAtEnd(), viteSingleFile(), order()],
  // Classic workers: a page opened from disk may not start module workers.
  worker: { format: 'iife' },
  build: { target: 'es2022', assetsInlineLimit: 1e8, chunkSizeWarningLimit: 1e5 },
  test: { include: ['tests/**/*.test.ts'], environment: 'node' },
})
