import { type APIRequestContext, expect } from '@playwright/test'

const DEFAULT_FAKE_API_BASE_URL = 'http://127.0.0.1:3130'

function getFakeApiBaseUrl(): string {
  return process.env.PLAYWRIGHT_FAKE_API_BASE_URL || DEFAULT_FAKE_API_BASE_URL
}

export async function switchScenario(
  request: APIRequestContext,
  scenarioId: string
): Promise<void> {
  const response = await request.post(
    `${getFakeApiBaseUrl()}/scenarios/switch/${scenarioId}`
  )

  expect(response.ok()).toBeTruthy()

  const payload = (await response.json()) as {
    success?: boolean
    currentScenario?: string
  }

  expect(payload.success).toBe(true)
  expect(payload.currentScenario).toBe(scenarioId)
}
