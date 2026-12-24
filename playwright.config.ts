import os from 'node:os'
import path from 'node:path'
import { defineConfig } from '@playwright/test'

// Runs the built app (`npm run build` first) against throwaway data, in the installed Chrome.
const data = process.env.POLISTAR_E2E_DATA ??= path.join(os.tmpdir(), `polistar-e2e-${Date.now()}`)
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  workers: 4,
  timeout: 20_000,
  use: { baseURL: 'http://localhost:5298', channel: 'chrome', viewport: { width: 1440, height: 900 }, trace: 'off', actionTimeout: 4000, screenshot: 'only-on-failure' },
  webServer: { command: 'node server/main.ts', url: 'http://localhost:5298/api/health', env: { POLISTAR_DATA: data, POLISTAR_PORT: '5298', POLISTAR_OBSIDIAN: path.join(data, 'no-vaults.json') } },
})
