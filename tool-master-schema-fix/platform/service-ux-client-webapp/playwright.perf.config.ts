import { defineConfig, devices } from '@playwright/test'

/**
 * Performance-measurement harness.
 *
 * Serves the PRODUCTION build (`vite build --mode=fake` + `vite preview`)
 * against the fake API with all artificial response delays zeroed
 * (FAKE_DELAY_MS=0), so measurements reflect front-end cost only and are
 * comparable run-to-run.
 *
 * Usage:
 *   npm run perf              # build + measure
 *   PERF_SKIP_BUILD=true npm run perf   # reuse existing dist/
 *   PERF_ITERATIONS=8 PERF_LABEL=after-fix npm run perf
 */

const fakeApiPort =
  Number.parseInt(process.env.PERF_FAKE_API_PORT || '', 10) || 3131
const appPort = Number.parseInt(process.env.PERF_APP_PORT || '', 10) || 4273
const skipBuild = process.env.PERF_SKIP_BUILD === 'true'

process.env.PERF_FAKE_API_BASE_URL = `http://127.0.0.1:${fakeApiPort}`

const buildStep = skipBuild ? '' : 'vite build --mode=fake && '
const webServerCommand = `${buildStep}concurrently -k --raw "FAKE_DELAY_MS=0 FAKE_API_PORT=${fakeApiPort} node fake/api.mjs" "FAKE_API_PORT=${fakeApiPort} vite preview --mode=fake --port ${appPort} --strictPort"`

export default defineConfig({
  testDir: './tests/perf',
  // Iterated journeys with multiple cold loads need generous room.
  timeout: 300_000,
  expect: {
    timeout: 20_000
  },
  fullyParallel: false,
  retries: 0,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: `http://127.0.0.1:${appPort}`,
    trace: 'off',
    screenshot: 'only-on-failure',
    video: 'off'
  },
  webServer: {
    command: webServerCommand,
    url: `http://127.0.0.1:${appPort}`,
    reuseExistingServer: false,
    timeout: 300_000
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
