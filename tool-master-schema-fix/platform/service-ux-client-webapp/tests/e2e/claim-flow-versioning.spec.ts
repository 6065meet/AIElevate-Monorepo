import {
  type APIRequestContext,
  expect,
  type Page,
  test
} from '@playwright/test'
import { switchScenario } from './helpers/fakeScenarios'

const CLAIM_FLOW_ROUTE_TEST_ID = 'claim-flow-content'
const CLAIM_FLOW_V2_TITLE = 'Claim Flow'
const CLAIMS_TAB_LABEL = 'Claims'
const ERROR_PAGE_TEST_ID = 'error-page'
const PAGE_NOT_FOUND_TITLE = 'Page Not Found'
const CLAIM_FLOW_VERSION_FLAG_KEY =
  'release-ux-ai-8166-enable-claimflow-version'

const SCENARIOS = {
  bothEnabled: 'claim-flow-versioning-both-enabled',
  v1Only: 'claim-flow-versioning-v1-only',
  v2Only: 'claim-flow-versioning-v2-only',
  noneEnabled: 'claim-flow-versioning-none-enabled'
} as const

interface VersionedFeatureFlagValue {
  defaultVersion: number
  versions: Array<{
    value: number
    enabled: boolean
  }>
}

function getClaimFlowV1Content(page: Page) {
  return page.getByTestId(CLAIM_FLOW_ROUTE_TEST_ID)
}

function getErrorPage(page: Page) {
  return page.getByTestId(ERROR_PAGE_TEST_ID)
}

async function expectClaimFlowVersionFlag(
  request: APIRequestContext,
  expectedValue: VersionedFeatureFlagValue
) {
  const response = await request.get(
    `/api/feature-flags/${CLAIM_FLOW_VERSION_FLAG_KEY}`
  )

  expect(response.ok()).toBeTruthy()

  const payload = (await response.json()) as {
    featureFlagKey: string
    value: VersionedFeatureFlagValue
  }

  expect(payload).toEqual({
    featureFlagKey: CLAIM_FLOW_VERSION_FLAG_KEY,
    value: expectedValue
  })
}

async function expectClaimFlowV1Page(page: Page) {
  await expect(page).toHaveURL(/\/claim-flow\/1\/?$/)
  await expect(getClaimFlowV1Content(page)).toBeVisible()
}

async function expectClaimFlowV2Page(page: Page) {
  await expect(page).toHaveURL(/\/claim-flow\/2\/claims\/?$/)
  await expect(
    page.getByRole('heading', { name: CLAIM_FLOW_V2_TITLE })
  ).toBeVisible()
  await expect(page.getByRole('tab', { name: CLAIMS_TAB_LABEL })).toBeVisible()
}

async function expectNotFoundPage(page: Page) {
  await expect(getErrorPage(page)).toBeVisible()
  await expect(
    page.getByRole('heading', { name: PAGE_NOT_FOUND_TITLE })
  ).toBeVisible()
}

test.describe('Claim Flow versioning', () => {
  test('routes to claim flow v2 when both versions are enabled', async ({
    page,
    request
  }) => {
    await switchScenario(request, SCENARIOS.bothEnabled)

    await expectClaimFlowVersionFlag(request, {
      versions: [
        { value: 1, enabled: true },
        { value: 2, enabled: true }
      ],
      defaultVersion: 2
    })

    await page.goto('/claim-flow')

    await expectClaimFlowV2Page(page)
  })

  test('routes to claim flow v1 when only version 1 is enabled', async ({
    page,
    request
  }) => {
    await switchScenario(request, SCENARIOS.v1Only)

    await expectClaimFlowVersionFlag(request, {
      versions: [
        { value: 1, enabled: true },
        { value: 2, enabled: false }
      ],
      defaultVersion: 1
    })

    await page.goto('/claim-flow')

    await expectClaimFlowV1Page(page)
  })

  test('routes to claim flow v2 when only version 2 is enabled', async ({
    page,
    request
  }) => {
    await switchScenario(request, SCENARIOS.v2Only)

    await expectClaimFlowVersionFlag(request, {
      versions: [
        { value: 1, enabled: false },
        { value: 2, enabled: true }
      ],
      defaultVersion: 2
    })

    await page.goto('/claim-flow')

    await expectClaimFlowV2Page(page)
  })

  test('shows page not found when no claim flow versions are enabled', async ({
    page,
    request
  }) => {
    await switchScenario(request, SCENARIOS.noneEnabled)

    await expectClaimFlowVersionFlag(request, {
      versions: [
        { value: 1, enabled: false },
        { value: 2, enabled: false }
      ],
      defaultVersion: 2
    })

    await page.goto('/claim-flow')

    await expectNotFoundPage(page)
  })
})
