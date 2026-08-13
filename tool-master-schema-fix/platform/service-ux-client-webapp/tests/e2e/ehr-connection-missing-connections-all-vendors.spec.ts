import {
  type APIRequestContext,
  expect,
  type Locator,
  type Page,
  test
} from '@playwright/test'
import { switchScenario } from './helpers/fakeScenarios'

/**
 * Bad-data coverage: an organization is persisted without one or more of the
 * connections its EHR vendor requires. The edit drawer must let an admin create
 * the missing connection for EVERY vendor type, not just the SQL/SMB vendors.
 *
 * @see tests/e2e/ehr-connection-missing-connections.spec.ts for the NextGen-only
 * variant this generalises.
 */

const SCENARIO = 'ehr-connection-missing-connections-all-vendors'

// The drawer footer renders one consolidated Save/Test & Save button for
// every currently open section, so its key is fixed rather than per-section.
const SAVE_BUTTON_KEY = 'save'

type EditableSection = 'database' | 'fileShare' | 'apiConnection'

const ORGANIZATION_IDS = {
  nextgenOk: 'org-mv-nextgen-ok',
  nextgenMissingSql: 'org-mv-nextgen-missing-sql',
  nextgenMissingSmb: 'org-mv-nextgen-missing-smb',
  nextgenMissingBoth: 'org-mv-nextgen-missing-both',
  nextgenOrphanBoth: 'org-mv-nextgen-orphan-both',
  athenaOk: 'org-mv-athena-ok',
  athenaMissingApi: 'org-mv-athena-missing-api',
  athenaOrphanApi: 'org-mv-athena-orphan-api',
  paragonMissingApi: 'org-mv-paragon-missing-api'
} as const

const FIELD_KEYS = {
  database: {
    host: 'edit-organization-modal-domain-field',
    port: 'edit-organization-modal-port-field',
    database: 'edit-organization-modal-database-field',
    username: 'edit-organization-modal-username-field',
    password: 'edit-organization-modal-password-field'
  },
  fileShare: {
    smbPath: 'edit-organization-modal-file-share-smb-path-field',
    username: 'edit-organization-modal-file-share-username-field',
    password: 'edit-organization-modal-file-share-password-field'
  },
  apiConnection: {
    baseUrl: 'edit-organization-modal-api-connect-base-url-field',
    clientId: 'edit-organization-modal-api-connect-client-id-field',
    clientSecret: 'edit-organization-modal-api-connect-client-secret-field'
  }
} as const

interface ConnectionSnapshot {
  id?: string
  type?: string
}

interface OrganizationSnapshot {
  id: string
  status?: string
  error_code?: string
  connection_ids?: string[]
  connection?: ConnectionSnapshot
  connections?: ConnectionSnapshot[]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function parseConnectionSnapshot(
  value: unknown
): ConnectionSnapshot | undefined {
  if (!isRecord(value)) {
    return undefined
  }

  const id = typeof value.id === 'string' ? value.id : undefined
  const type = typeof value.type === 'string' ? value.type : undefined

  if (!id && !type) {
    return undefined
  }

  return { id, type }
}

function parseOrganizationSnapshot(
  value: unknown
): OrganizationSnapshot | undefined {
  if (!isRecord(value) || typeof value.id !== 'string') {
    return undefined
  }

  return {
    id: value.id,
    status: typeof value.status === 'string' ? value.status : undefined,
    error_code:
      typeof value.error_code === 'string' ? value.error_code : undefined,
    connection_ids: Array.isArray(value.connection_ids)
      ? value.connection_ids.filter(
          (item): item is string => typeof item === 'string'
        )
      : undefined,
    connection: parseConnectionSnapshot(value.connection),
    connections: Array.isArray(value.connections)
      ? value.connections
          .map(item => parseConnectionSnapshot(item))
          .filter((item): item is ConnectionSnapshot => !!item)
      : undefined
  }
}

async function getOrganization(
  request: APIRequestContext,
  organizationId: string
): Promise<OrganizationSnapshot> {
  const response = await request.get('/api/organizations/all')
  expect(response.ok()).toBeTruthy()

  const payload: unknown = await response.json()
  const organizations = Array.isArray(payload)
    ? payload
    : isRecord(payload) && Array.isArray(payload.data)
      ? payload.data
      : null

  if (!organizations) {
    throw new Error(
      'Expected /organizations/all to return an array or { data: [] } payload'
    )
  }

  const organization = organizations
    .map(item => parseOrganizationSnapshot(item))
    .find(item => item?.id === organizationId)

  if (!organization) {
    throw new Error(`Expected organization '${organizationId}' to be present`)
  }

  return organization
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

function getDrawer(page: Page): Locator {
  return page.getByRole('dialog', { name: 'Drawer' })
}

async function openOrganizationDrawer(
  page: Page,
  organizationId: string
): Promise<void> {
  await page.goto(`/ehr-connection/2/organization/${organizationId}/edit`)
  await expect(getDrawer(page)).toBeVisible()
}

// The drawer footer renders one consolidated Save/Test & Save button for every
// section being edited, so its key does not name a section.
function getSaveButton(page: Page): Locator {
  return getDrawer(page)
    .locator('[data-testid-key="save-open-sections"]')
    .first()
}

async function openSectionEditor(
  page: Page,
  section: EditableSection
): Promise<void> {
  const drawer = getDrawer(page)
  const editButton = drawer
    .locator(`[data-testid-key="edit-${section}"]`)
    .first()

  // Sections with a persisted error auto-expand, so the Edit button may already
  // be replaced by the in-progress editing state.
  if ((await editButton.count()) > 0) {
    await expect(editButton).toBeVisible()
    await editButton.click()
  }

  await expect(getSaveButton(page)).toBeVisible()
}

async function fillFieldByKey(
  page: Page,
  testIdKey: string,
  value: string
): Promise<void> {
  const fieldRoot = getDrawer(page)
    .locator(`[data-testid-key="${testIdKey}"]`)
    .first()

  await expect(fieldRoot).toBeVisible()

  const input = fieldRoot.locator('input, textarea').first()
  await expect(input).toBeEditable()
  await input.fill(value)
}

async function testAndSaveSection(
  page: Page,
  organizationId: string,
  section: EditableSection
): Promise<void> {
  const drawer = getDrawer(page)
  const saveButton = getSaveButton(page)

  await expect(saveButton).toBeVisible()

  const waitForOrganizationUpdate = page.waitForResponse(
    response =>
      response.request().method() === 'PUT' &&
      response
        .url()
        .includes(`/organizations/multiconnection/${organizationId}`),
    { timeout: 30_000 }
  )

  // Save handlers refetch organizations to refresh route-level status state.
  const waitForOrganizationsRefresh = page.waitForResponse(
    response =>
      response.request().method() === 'GET' &&
      response.url().includes('/api/organizations/all') &&
      response.ok(),
    { timeout: 30_000 }
  )

  await saveButton.click()

  const [updateResponse] = await Promise.all([
    waitForOrganizationUpdate,
    waitForOrganizationsRefresh
  ])

  expect(
    updateResponse.ok(),
    `Creating the missing ${section} connection failed with HTTP ${updateResponse.status()}: ${await updateResponse.text()}`
  ).toBeTruthy()

  // A successful save collapses the section back to its read-only state.
  await expect(
    drawer.locator(`[data-testid-key="edit-${section}"]`).first()
  ).toBeVisible()
}

async function fillDatabaseConnection(
  page: Page,
  organizationId: string
): Promise<void> {
  await openSectionEditor(page, 'database')

  await fillFieldByKey(
    page,
    FIELD_KEYS.database.host,
    `db.repaired-${organizationId}.example.com`
  )
  await fillFieldByKey(page, FIELD_KEYS.database.port, '1433')
  await fillFieldByKey(
    page,
    FIELD_KEYS.database.database,
    `ehr_${organizationId.replace(/[^a-zA-Z0-9]/g, '_')}`
  )
  await fillFieldByKey(page, FIELD_KEYS.database.username, 'repair_sql_user')
  await fillFieldByKey(
    page,
    FIELD_KEYS.database.password,
    'RepairSqlPassword1!'
  )
}

async function repairDatabaseConnection(
  page: Page,
  organizationId: string
): Promise<void> {
  await fillDatabaseConnection(page, organizationId)
  await testAndSaveSection(page, organizationId, 'database')
}

async function fillFileShareConnection(
  page: Page,
  organizationId: string
): Promise<void> {
  await openSectionEditor(page, 'fileShare')

  const safeOrganizationId = organizationId.replace(/[^a-zA-Z0-9]/g, '-')
  await fillFieldByKey(
    page,
    FIELD_KEYS.fileShare.smbPath,
    `\\\\files.repaired-${safeOrganizationId}.example.com\\ehr_share`
  )
  await fillFieldByKey(page, FIELD_KEYS.fileShare.username, 'repair_smb_user')
  await fillFieldByKey(
    page,
    FIELD_KEYS.fileShare.password,
    'RepairSmbPassword1!'
  )
}

async function repairFileShareConnection(
  page: Page,
  organizationId: string
): Promise<void> {
  await fillFileShareConnection(page, organizationId)
  await testAndSaveSection(page, organizationId, 'fileShare')
}

async function repairApiConnection(
  page: Page,
  organizationId: string
): Promise<void> {
  await openSectionEditor(page, 'apiConnection')

  await fillFieldByKey(
    page,
    FIELD_KEYS.apiConnection.baseUrl,
    'https://api.preview.platform.athenahealth.com/v1/195900'
  )
  await fillFieldByKey(
    page,
    FIELD_KEYS.apiConnection.clientId,
    'repair-client-id-0123456789'
  )
  await fillFieldByKey(
    page,
    FIELD_KEYS.apiConnection.clientSecret,
    'RepairClientSecret1!'
  )

  await testAndSaveSection(page, organizationId, 'apiConnection')
}

async function expectRepairedOrganization(
  request: APIRequestContext,
  organizationId: string,
  expectedTypes: string[]
): Promise<void> {
  const organization = await getOrganization(request, organizationId)

  expect(getConnectionTypes(organization)).toEqual([...expectedTypes].sort())
  expect(organization.connection_ids ?? []).toHaveLength(expectedTypes.length)
  expect(organization.status).toBe('healthy')
  expect(organization.error_code).toBeUndefined()
}

test.beforeEach(async ({ request }) => {
  await switchScenario(request, SCENARIO)
})

// AI-15076: an organization with both connections broken used to expose only
// the first section's save button, so the other section's edits were silently
// dropped. One consolidated button now submits both.
test('repairs both NextGen connections from a single save', async ({
  page,
  request
}) => {
  const organizationId = ORGANIZATION_IDS.nextgenMissingBoth

  expect(
    getConnectionTypes(await getOrganization(request, organizationId))
  ).toEqual([])

  await openOrganizationDrawer(page, organizationId)

  await fillDatabaseConnection(page, organizationId)
  await fillFileShareConnection(page, organizationId)

  const drawer = getDrawer(page)
  await expect(getSaveButton(page)).toHaveCount(1)
  await getSaveButton(page).click()

  // Both sections collapse back to read-only once their save lands.
  await expect(
    drawer.locator('[data-testid-key="edit-database"]').first()
  ).toBeVisible({ timeout: 30_000 })
  await expect(
    drawer.locator('[data-testid-key="edit-fileShare"]').first()
  ).toBeVisible({ timeout: 30_000 })

  await expectRepairedOrganization(request, organizationId, ['sql', 'smb'])
})

test('repairs missing SQL, SMB, and both-missing NextGen organizations', async ({
  page,
  request
}) => {
  expect(
    getConnectionTypes(
      await getOrganization(request, ORGANIZATION_IDS.nextgenMissingSql)
    )
  ).toEqual(['smb'])

  await openOrganizationDrawer(page, ORGANIZATION_IDS.nextgenMissingSql)
  await repairDatabaseConnection(page, ORGANIZATION_IDS.nextgenMissingSql)
  await expectRepairedOrganization(
    request,
    ORGANIZATION_IDS.nextgenMissingSql,
    ['sql', 'smb']
  )

  await openOrganizationDrawer(page, ORGANIZATION_IDS.nextgenMissingSmb)
  await repairFileShareConnection(page, ORGANIZATION_IDS.nextgenMissingSmb)
  await expectRepairedOrganization(
    request,
    ORGANIZATION_IDS.nextgenMissingSmb,
    ['sql', 'smb']
  )

  await openOrganizationDrawer(page, ORGANIZATION_IDS.nextgenMissingBoth)
  await repairDatabaseConnection(page, ORGANIZATION_IDS.nextgenMissingBoth)
  await repairFileShareConnection(page, ORGANIZATION_IDS.nextgenMissingBoth)
  await expectRepairedOrganization(
    request,
    ORGANIZATION_IDS.nextgenMissingBoth,
    ['sql', 'smb']
  )

  // The already-healthy organization must be untouched by the repairs above.
  await expectRepairedOrganization(request, ORGANIZATION_IDS.nextgenOk, [
    'sql',
    'smb'
  ])
})

test('repairs an athenahealth organization with no API connection', async ({
  page,
  request
}) => {
  expect(
    getConnectionTypes(
      await getOrganization(request, ORGANIZATION_IDS.athenaMissingApi)
    )
  ).toEqual([])

  await openOrganizationDrawer(page, ORGANIZATION_IDS.athenaMissingApi)
  await repairApiConnection(page, ORGANIZATION_IDS.athenaMissingApi)
  await expectRepairedOrganization(request, ORGANIZATION_IDS.athenaMissingApi, [
    'api'
  ])

  await expectRepairedOrganization(request, ORGANIZATION_IDS.athenaOk, ['api'])
})

test('repairs an athenahealth organization whose API connection record is orphaned', async ({
  page,
  request
}) => {
  const before = await getOrganization(
    request,
    ORGANIZATION_IDS.athenaOrphanApi
  )
  expect(getConnectionTypes(before)).toEqual([])
  expect(before.connection_ids ?? []).toHaveLength(1)

  await openOrganizationDrawer(page, ORGANIZATION_IDS.athenaOrphanApi)
  await repairApiConnection(page, ORGANIZATION_IDS.athenaOrphanApi)
  await expectRepairedOrganization(request, ORGANIZATION_IDS.athenaOrphanApi, [
    'api'
  ])
})

test('repairs a NextGen organization whose SQL and file share records are both orphaned', async ({
  page,
  request
}) => {
  const before = await getOrganization(
    request,
    ORGANIZATION_IDS.nextgenOrphanBoth
  )
  expect(getConnectionTypes(before)).toEqual([])
  expect(before.connection_ids ?? []).toHaveLength(2)

  await openOrganizationDrawer(page, ORGANIZATION_IDS.nextgenOrphanBoth)
  await repairDatabaseConnection(page, ORGANIZATION_IDS.nextgenOrphanBoth)
  await repairFileShareConnection(page, ORGANIZATION_IDS.nextgenOrphanBoth)
  await expectRepairedOrganization(
    request,
    ORGANIZATION_IDS.nextgenOrphanBoth,
    ['sql', 'smb']
  )
})

test('repairs a Paragon Denali organization with no API connection', async ({
  page,
  request
}) => {
  expect(
    getConnectionTypes(
      await getOrganization(request, ORGANIZATION_IDS.paragonMissingApi)
    )
  ).toEqual([])

  await openOrganizationDrawer(page, ORGANIZATION_IDS.paragonMissingApi)
  await repairApiConnection(page, ORGANIZATION_IDS.paragonMissingApi)
  await expectRepairedOrganization(
    request,
    ORGANIZATION_IDS.paragonMissingApi,
    ['api']
  )
})
