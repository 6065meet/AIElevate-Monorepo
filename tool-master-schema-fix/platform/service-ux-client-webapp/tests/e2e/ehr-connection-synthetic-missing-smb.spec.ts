import {
  type APIRequestContext,
  expect,
  type Locator,
  type Page,
  test
} from '@playwright/test'
import { switchScenario } from './helpers/fakeScenarios'

const SCENARIOS = {
  syntheticMissingSmb: 'ehr-connection-v1-v2-synthetic-missing-smb'
} as const

const ORGANIZATION_ID = 'org-v1-v2-synthetic-missing-smb'
const ORGANIZATION_NAME_FRAGMENT = 'Legacy Missing SMB'
const MISSING_SMB_TOOLTIP_TEXT =
  'A required SMB file share connection is missing for this organization.'

const CONNECTION_ERROR_BANNER_TEST_ID = 'connection-error-banner'
// The drawer footer renders one consolidated Save/Test & Save button for
// every currently open section, so its key is fixed rather than per-section.
const SAVE_BUTTON_KEY = 'save'
interface ConnectionSnapshot {
  type?: string
}

interface OrganizationSnapshot {
  id: string
  status?: string
  error_code?: string
  connection?: ConnectionSnapshot
  connections?: ConnectionSnapshot[]
}

function getConnectionErrorBanner(page: Page) {
  return page.getByTestId(CONNECTION_ERROR_BANNER_TEST_ID)
}

function getSideMenuOrganizationStatusIcon(page: Page) {
  return page
    .locator('[data-testid-key="side-menu-ehr-connection"]')
    .locator('[role="alert"]')
    .first()
}

function getGridRow(page: Page, organizationNameFragment: string): Locator {
  return page
    .getByRole('row', { name: new RegExp(organizationNameFragment, 'i') })
    .first()
}

function parseOrganizationSnapshot(
  value: unknown
): OrganizationSnapshot | null {
  if (typeof value !== 'object' || value === null) {
    return null
  }

  const record = value as Record<string, unknown>
  if (typeof record.id !== 'string') {
    return null
  }

  const connection =
    typeof record.connection === 'object' && record.connection !== null
      ? {
          type:
            typeof (record.connection as Record<string, unknown>).type ===
            'string'
              ? (record.connection as Record<string, unknown>).type
              : undefined
        }
      : undefined

  const connections = Array.isArray(record.connections)
    ? record.connections
        .filter(item => typeof item === 'object' && item !== null)
        .map(item => ({
          type:
            typeof (item as Record<string, unknown>).type === 'string'
              ? (item as Record<string, unknown>).type
              : undefined
        }))
    : undefined

  return {
    id: record.id,
    status: typeof record.status === 'string' ? record.status : undefined,
    error_code:
      typeof record.error_code === 'string' ? record.error_code : undefined,
    connection,
    connections
  }
}

function getConnectionTypes(organization: OrganizationSnapshot): string[] {
  const types = new Set<string>()

  if (organization.connection?.type) {
    types.add(organization.connection.type)
  }

  for (const connection of organization.connections ?? []) {
    if (connection.type) {
      types.add(connection.type)
    }
  }

  return [...types].sort()
}

async function getOrganizationOrThrow(
  request: APIRequestContext,
  organizationId: string
): Promise<OrganizationSnapshot> {
  const response = await request.get('/api/organizations/all')
  expect(response.ok()).toBeTruthy()

  const payload = await response.json()
  const organizations = Array.isArray(payload)
    ? payload
    : Array.isArray(payload?.data)
      ? payload.data
      : []

  const organization = organizations
    .map(item => parseOrganizationSnapshot(item))
    .find(item => item?.id === organizationId)

  if (!organization) {
    throw new Error(`Expected organization '${organizationId}' to exist`)
  }

  return organization
}

/**
 * The organization's raw payload is healthy with a SQL-only connection set; the missing-SMB error
 * is derived in the front end. This used to also assert that the v1 EHR route left the same row
 * healthy, which is what made the contrast visible — that route was removed with the rest of the
 * v1 UI in AI-13155, so the raw-payload assertions below now carry that half of the contract.
 */
test('shows the synthetic missing SMB error on the global and EHR connection surfaces', async ({
  page,
  request
}) => {
  await switchScenario(request, SCENARIOS.syntheticMissingSmb)

  const organization = await getOrganizationOrThrow(request, ORGANIZATION_ID)
  expect(organization.status).toBe('healthy')
  expect(organization.error_code).toBeUndefined()
  expect(getConnectionTypes(organization)).toEqual(['sql'])

  await page.goto('/ehr-connection/2')
  await expect(
    page.getByRole('heading', { name: 'EHR Connection' })
  ).toBeVisible()
  await expect(getConnectionErrorBanner(page)).toBeVisible()
  await expect(getSideMenuOrganizationStatusIcon(page)).toBeVisible()

  const gridRow = getGridRow(page, ORGANIZATION_NAME_FRAGMENT)
  await expect(gridRow).toBeVisible()
  await expect(gridRow).toContainText('Error')
  await expect(
    gridRow.getByRole('button', { name: MISSING_SMB_TOOLTIP_TEXT })
  ).toBeVisible()

  await page.goto(`/ehr-connection/2/organization/${ORGANIZATION_ID}/edit`)
  await expect(page.getByRole('dialog', { name: 'Drawer' })).toBeVisible()
  await expect(
    page.getByRole('heading', { name: 'File Share Connection', level: 3 })
  ).toBeVisible()
  // Assert the section's submit control by its test id, not its label: the label is "Try Again"
  // only after a test has already failed in this session, and "Test & Save" on first open.
  await expect(
    page.locator(`[data-testid-key="${SAVE_BUTTON_KEY}"]`)
  ).toBeVisible()
  await expect(
    page.getByRole('textbox', { name: /SMB Share Path/i })
  ).toBeVisible()
})
