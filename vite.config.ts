import vue from '@vitejs/plugin-vue'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [vue(), viteSingleFile()],
  assetsInclude: ['**/*.bin'],
  // Classic workers: a page opened from disk may not start module workers.
  worker: { format: 'iife' },
  build: { target: 'es2022', assetsInlineLimit: 1e8, chunkSizeWarningLimit: 1e5 },
  test: { include: ['tests/**/*.test.ts'], environment: 'node' },
})
