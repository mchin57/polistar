import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

// `npm run dev` proxies the API to a running `npm start` (port 5200).
export default defineConfig({
  plugins: [react()],
  build: { chunkSizeWarningLimit: 1500 },
  server: { port: 5201, proxy: { '/api': { target: 'http://127.0.0.1:5200', changeOrigin: true } } },
  test: { include: ['tests/**/*.test.ts'], environment: 'node' },
})
