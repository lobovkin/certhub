import { defineConfig } from '@playwright/test'

const PORT = 8091
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  use: { baseURL: `http://localhost:${PORT}` },
  // The server sends the same headers as production, so the content policy is tested too.
  webServer: { command: `node scripts/build.ts && node scripts/serve.ts`, env: { PORT: String(PORT) }, port: PORT, reuseExistingServer: false },
})
