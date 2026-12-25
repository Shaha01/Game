import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  server: { port: 5188, strictPort: true, fs: { allow: ['.'] } },
  build: { target: 'es2022', chunkSizeWarningLimit: 900, assetsInlineLimit: 0 },
})
