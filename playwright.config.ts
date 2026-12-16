import { defineConfig, devices } from '@playwright/test'

const PORT = 3100
const permissions = ['clipboard-read', 'clipboard-write']

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    reducedMotion: 'reduce',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 }, permissions },
    },
    { name: 'mobile', use: { ...devices['Pixel 7'], permissions } },
    { name: 'iphone', use: devices['iPhone 15'] },
  ],
  webServer: {
    command: 'bun run start',
    env: { PORT: String(PORT) },
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
})
