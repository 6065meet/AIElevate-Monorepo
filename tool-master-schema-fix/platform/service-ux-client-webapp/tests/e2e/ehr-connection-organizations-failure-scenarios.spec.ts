import {
  type APIRequestContext,
  expect,
  type Page,
  test
} from '@playwright/test'
import { switchScenario } from './helpers/fakeScenarios'

const CONNECTION_ERROR_BANNER_TEST_ID = 'connection-error-banner'
const ERROR_PAGE_TEST_ID = 'error-page'
const DATA_GRID_TEST_ID = 'data-grid--container'
const ORGANIZATIONS_LOAD_ERROR_TITLE = 'Unable to Load Organizations'
const ORGANIZATIONS_LOAD_ERROR_SUBTITLE =
  "We couldn't load your organizations. Please reload the page or contact support if the problem persists."
const RELOAD_PAGE_LABEL = 'Reload Page'

const SCENARIOS = {
  /** Healthy baseline; the fault scenario below is an override on top of it. */
  healthy: 'single-organization',
  organizationsFailAlways: 'organizations-all-fails-always'
} as const

function getConnectionErrorBanner(page: Page) {
  return page.getByTestId(CONNECTION_ERROR_BANNER_TEST_ID)
}

function getOrganizationsLoadErrorPage(page: Page) {
  return page.getByTestId(ERROR_PAGE_TEST_ID)
}

function waitForOrganizationsResponse(page: Page, statusCode: number) {
  return page.waitForResponse(
    response =>
      response.request().method() === 'GET' &&
      response.url().includes('/api/organizations/all') &&
      response.status() === statusCode,
    { timeout: 30_000 }
  )
}

/**
 * Lands the context on an app page under a healthy scenario, so the fault can be armed against a
 * session that is already logged in.
 *
 * The first navigation of a fresh context redirects through `/api/auth/openid` → `/login/return`,
 * and the app starts an organizations load on the pre-redirect render that the redirect then
 * throws away. Logging in first keeps that discarded request out of the window under test, so the
 * load being asserted on is the only organizations request the test has to account for.
 */
async function signInUnderHealthyScenario(
  page: Page,
  request: APIRequestContext
): Promise<void> {
  await switchScenario(request, SCENARIOS.healthy)

  // The successful organizations load is the signal that the redirect dance is over and the
  // authenticated stores have initialised. Waiting on the URL alone is not enough — the
  // requested path is already in place before the login redirect even starts.
  const signedIn = waitForOrganizationsResponse(page, 200)
  await page.goto('/dashboard')
  await signedIn
}

test.describe('EHR connection organizations API failures', () => {
  test('shows major organizations-load error page after a single failed request', async ({
    page,
    request
  }) => {
    await signInUnderHealthyScenario(page, request)
    await switchScenario(request, SCENARIOS.organizationsFailAlways)

    // Count requests that actually reached the server and came back; a request cancelled by a
    // navigation never exercised the no-retry behaviour this asserts.
    let organizationsRequestCount = 0
    page.on('requestfinished', request => {
      if (request.url().includes('/api/organizations/all')) {
        organizationsRequestCount++
      }
    })

    const firstFailureResponse = waitForOrganizationsResponse(page, 503)

    // 'commit' rather than the default 'load': a page load may still redirect through
    // auto-login, and that second navigation would otherwise abort this one.
    await page.goto('/ehr-connection/2', { waitUntil: 'commit' })

    await firstFailureResponse

    await expect(getOrganizationsLoadErrorPage(page)).toBeVisible({
      timeout: 30_000
    })

    // A single failure surfaces the error immediately — no retries.
    expect(organizationsRequestCount).toBe(1)
    await expect(
      page.getByRole('heading', { name: ORGANIZATIONS_LOAD_ERROR_TITLE })
    ).toBeVisible()
    await expect(
      page.getByText(ORGANIZATIONS_LOAD_ERROR_SUBTITLE)
    ).toBeVisible()
    await expect(
      page.getByRole('button', { name: RELOAD_PAGE_LABEL })
    ).toBeVisible()

    await expect(
      page.getByRole('heading', { name: 'EHR Connection' })
    ).toHaveCount(0)
    await expect(getConnectionErrorBanner(page)).toHaveCount(0)
  })

  test('recovers via Reload Page after a single organizations endpoint failure', async ({
    page,
    request
  }) => {
    await switchScenario(request, SCENARIOS.healthy)

    // Fail at the network layer rather than with the fails-once scenario. That scenario's single
    // injected failure is consumed by whichever request arrives first, and a page load may or may
    // not redirect through auto-login first — when it does, the discarded pre-redirect request
    // burns the failure and the load under test succeeds. Failing every request until the error
    // page is on screen makes the outcome independent of how many loads the redirect costs.
    let organizationsShouldFail = true
    await page.route('**/api/organizations/all*', async route => {
      if (!organizationsShouldFail) {
        await route.continue()
        return
      }

      await route.fulfill({
        status: 503,
        contentType: 'application/json',
        body: JSON.stringify({
          success: false,
          message: 'Simulated organizations list failure'
        })
      })
    })

    await page.goto('/ehr-connection/2', { waitUntil: 'commit' })

    await expect(getOrganizationsLoadErrorPage(page)).toBeVisible({
      timeout: 30_000
    })

    organizationsShouldFail = false
    const recoveryResponse = waitForOrganizationsResponse(page, 200)

    await page.getByRole('button', { name: RELOAD_PAGE_LABEL }).click()

    await recoveryResponse

    await expect(getOrganizationsLoadErrorPage(page)).toHaveCount(0)
    await expect(
      page.getByRole('heading', { name: 'EHR Connection' })
    ).toBeVisible()
    // Scope to the grid: the org picker's off-screen width-measurement ruler renders every org
    // name too, so an unscoped getByText matches two elements (one of them hidden).
    await expect(
      page.getByTestId(DATA_GRID_TEST_ID).getByText('Dev Organization')
    ).toBeVisible()
    await expect(getConnectionErrorBanner(page)).toHaveCount(0)
  })
})
