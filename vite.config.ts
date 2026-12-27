import vue from '@vitejs/plugin-vue'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [vue(), viteSingleFile()],
  assetsInclude: ['**/*.bin'],
  worker: { format: 'es' },
  build: { target: 'es2022', assetsInlineLimit: 1e8, chunkSizeWarningLimit: 1e5 },
  test: { include: ['tests/**/*.test.ts'], environment: 'node' },
})
