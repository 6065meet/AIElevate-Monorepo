import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, type Page, test } from '@playwright/test'
import {
  applyThrottling,
  collectSample,
  formatStats,
  installPerfObservers,
  type JourneySample,
  type JourneyStats,
  NetworkTracker,
  summarize,
  throttleOptionsFromEnv
} from './helpers/metrics'

/**
 * Cold-load performance journeys against the production build + zero-delay
 * fake API. Each iteration uses a fresh browser context (empty cache), so
 * every sample is a cold load.
 *
 * Env knobs:
 *   PERF_ITERATIONS - samples per journey (default 4)
 *   PERF_LABEL      - name for the results file (default "baseline")
 */

const ITERATIONS = Number.parseInt(process.env.PERF_ITERATIONS || '', 10) || 4
const LABEL = process.env.PERF_LABEL || 'baseline'
const RESULTS_DIR = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  'results'
)
const SCENARIO = process.env.PERF_SCENARIO || 'full-production'

interface Journey {
  name: string
  path: string
  ready: (page: Page) => Promise<void>
}

const JOURNEYS: Journey[] = [
  {
    name: 'dashboard',
    path: '/dashboard',
    ready: async page => {
      await expect(
        page.locator('.recharts-responsive-container').first()
      ).toBeVisible()
    }
  },
  {
    name: 'ehr-connection-grid',
    path: '/ehr-connection',
    ready: async page => {
      await expect(page.locator('.ag-row').first()).toBeVisible()
    }
  },
  {
    name: 'claim-flow-grid',
    path: '/claim-flow',
    ready: async page => {
      await expect(page.locator('.ag-row').first()).toBeVisible()
    }
  }
]

const allStats: JourneyStats[] = []

test.beforeAll(async ({ request }) => {
  const base = process.env.PERF_FAKE_API_BASE_URL || 'http://127.0.0.1:3131'
  const response = await request.post(`${base}/scenarios/switch/${SCENARIO}`)
  expect(response.ok()).toBeTruthy()
})

for (const journey of JOURNEYS) {
  test(`journey: ${journey.name}`, async ({ browser }) => {
    const samples: JourneySample[] = []

    for (let iteration = 0; iteration < ITERATIONS; iteration++) {
      const context = await browser.newContext()
      const page = await context.newPage()
      try {
        const tracker = new NetworkTracker(page)
        await applyThrottling(page, throttleOptionsFromEnv())
        await installPerfObservers(page)
        await page.goto(journey.path)
        await journey.ready(page)
        const readyMs = await page.evaluate(() => performance.now())
        // Give LCP/CLS/longtask observers a beat to flush their queues.
        await page.waitForTimeout(500)
        const sample = await collectSample(page, Math.round(readyMs))
        const network = await tracker.totals()
        samples.push({ ...sample, ...network })
      } finally {
        await context.close()
      }
    }

    const stats = summarize(journey.name, samples)
    allStats.push(stats)
    console.log(`\n${formatStats(stats)}\n`)
  })
}

test.afterAll(() => {
  if (allStats.length === 0) {
    return
  }
  fs.mkdirSync(RESULTS_DIR, { recursive: true })
  const file = path.join(RESULTS_DIR, `${LABEL}.json`)
  fs.writeFileSync(
    file,
    JSON.stringify(
      {
        label: LABEL,
        scenario: SCENARIO,
        iterations: ITERATIONS,
        recordedAt: new Date().toISOString(),
        journeys: allStats
      },
      null,
      2
    )
  )
  console.log(`\nPerf results written to ${file}`)
})
