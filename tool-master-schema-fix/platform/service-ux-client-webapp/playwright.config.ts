import { defineConfig, devices } from '@playwright/test'

const fakeApiPort =
  Number.parseInt(process.env.PLAYWRIGHT_FAKE_API_PORT || '', 10) || 3130
const fakeApiBaseUrl =
  process.env.PLAYWRIGHT_FAKE_API_BASE_URL || `http://127.0.0.1:${fakeApiPort}`
const appPort =
  Number.parseInt(process.env.PLAYWRIGHT_APP_PORT || '', 10) || 5174

process.env.PLAYWRIGHT_FAKE_API_BASE_URL = fakeApiBaseUrl

const webServerCommand = `node fake/scenarios-cli.mjs switch missing-connections && concurrently -k --raw "FAKE_API_PORT=${fakeApiPort} node fake/api.mjs" "FAKE_API_PORT=${fakeApiPort} vite --mode=fake --port ${appPort}"`

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 90_000,
  expect: {
    timeout: 10_000
  },
  fullyParallel: false,
  retries: process.env.CI ? 2 : 0,
  workers: 1,
  reporter: process.env.CI
    ? [['list'], ['html', { open: 'never' }]]
    : [['list']],
  use: {
    baseURL: `http://127.0.0.1:${appPort}`,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure'
  },
  webServer: {
    command: webServerCommand,
    url: `http://127.0.0.1:${appPort}`,
    reuseExistingServer: false,
    timeout: 180_000
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome']
      }
    }
  ]
})
