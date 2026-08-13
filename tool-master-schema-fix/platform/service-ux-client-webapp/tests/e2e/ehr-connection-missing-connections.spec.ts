import {
  type APIRequestContext,
  expect,
  type Page,
  test
} from '@playwright/test'
import { switchScenario } from './helpers/fakeScenarios'

const SCENARIOS = {
  missingConnections: 'missing-connections'
} as const

// The drawer footer renders one consolidated Save/Test & Save button for
// every currently open section, so its key is fixed rather than per-section.
const SAVE_BUTTON_KEY = 'save'

type EditableSection = 'database' | 'fileShare'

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

function getDrawer(page: Page) {
  return page.getByRole('dialog', { name: 'Drawer' })
}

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
  }
} as const

const ORGANIZATION_IDS = {
  missingSql: 'org-mc-missing-sql',
  missingSmb: 'org-mc-missing-smb',
  missingBoth: 'org-mc-missing-both',
  complete: 'org-mc-ok-both'
} as const

const CONNECTION_ERROR_BANNER_TEST_ID = 'connection-error-banner'

function getConnectionErrorBanner(page: Page) {
  return page.getByTestId(CONNECTION_ERROR_BANNER_TEST_ID)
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

  return {
    id,
    type
  }
}

function parseConnectionSnapshotArray(
  value: unknown
): ConnectionSnapshot[] | undefined {
  if (!Array.isArray(value)) {
    return undefined
  }

  return value
    .map(item => parseConnectionSnapshot(item))
    .filter((item): item is ConnectionSnapshot => !!item)
}

function parseStringArray(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) {
    return undefined
  }

  return value.filter((item): item is string => typeof item === 'string')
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
    connection_ids: parseStringArray(value.connection_ids),
    connection: parseConnectionSnapshot(value.connection),
    connections: parseConnectionSnapshotArray(value.connections)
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

function getOrganizationOrThrow(
  organizationsById: Record<string, OrganizationSnapshot>,
  organizationId: string
): OrganizationSnapshot {
  const organization = organizationsById[organizationId]

  if (!organization) {
    throw new Error(`Expected organization '${organizationId}' to be present`)
  }

  return organization
}

async function getOrganizationsById(
  request: APIRequestContext
): Promise<Record<string, OrganizationSnapshot>> {
  const response = await request.get('/api/organizations/all')
  expect(response.ok()).toBeTruthy()

  const payload = await response.json()
  const organizations = Array.isArray(payload)
    ? payload
    : Array.isArray(payload?.data)
      ? payload.data
      : null
  if (!organizations) {
    throw new Error(
      'Expected /organizations/all to return an array or { data: [] } payload'
    )
  }

  const organizationsById: Record<string, OrganizationSnapshot> = {}
  for (const item of organizations) {
    const organization = parseOrganizationSnapshot(item)
    if (organization) {
      organizationsById[organization.id] = organization
    }
  }

  return organizationsById
}

async function openOrganizationDrawer(
  page: Page,
  organizationId: string
): Promise<void> {
  await page.goto(`/ehr-connection/2/organization/${organizationId}/edit`)
  await expect(getDrawer(page)).toBeVisible()
}

async function openSectionEditor(
  page: Page,
  section: EditableSection
): Promise<void> {
  const drawer = getDrawer(page)
  const editButton = drawer
    .locator(`[data-testid-key="edit-${section}"]`)
    .first()
  const saveButton = drawer
    .getByRole('button', { name: /test.*save|try again/i })
    .first()

  if ((await editButton.count()) > 0) {
    await expect(editButton).toBeVisible()
    await editButton.click()
  }

  await expect(saveButton).toBeVisible()
}

async function fillFieldByKey(
  page: Page,
  testIdKey: string,
  value: string
): Promise<void> {
  const drawer = getDrawer(page)
  const fieldRoot = drawer.locator(`[data-testid-key="${testIdKey}"]`).first()

  await expect(fieldRoot).toBeVisible()

  const input = fieldRoot
    .locator('input, textarea, [contenteditable="true"]')
    .first()
  if ((await input.count()) > 0) {
    await input.fill(value)
    return
  }

  const textbox = fieldRoot.getByRole('textbox').first()
  if ((await textbox.count()) > 0) {
    await textbox.fill(value)
    return
  }

  throw new Error(`No editable input found for field '${testIdKey}'`)
}

async function expectEmptyEditablePasswordField(
  page: Page,
  testIdKey: string
): Promise<void> {
  const drawer = getDrawer(page)
  const fieldRoot = drawer.locator(`[data-testid-key="${testIdKey}"]`).first()
  const input = fieldRoot.locator('input').first()

  await expect(fieldRoot).toBeVisible()
  await expect(input).toBeVisible()
  await expect(input).toHaveValue('')
}

async function testAndSaveSection(
  page: Page,
  organizationId: string,
  section: EditableSection
): Promise<void> {
  const drawer = getDrawer(page)
  // The drawer footer renders one consolidated Save/Test & Save button for
  // every currently open section, so its key is fixed rather than per-section.
  const saveButton = drawer
    .locator(`[data-testid-key="${SAVE_BUTTON_KEY}"]`)
    .first()

  await expect(saveButton).toBeVisible()

  const waitForOrganizationUpdate = page.waitForResponse(
    response =>
      response.request().method() === 'PUT' &&
      response
        .url()
        .includes(`/organizations/multiconnection/${organizationId}`) &&
      response.ok(),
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
  await Promise.all([waitForOrganizationUpdate, waitForOrganizationsRefresh])

  await expect(
    drawer.locator(`[data-testid-key="edit-${section}"]`).first()
  ).toBeVisible()
}

async function repairDatabaseConnection(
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

  await testAndSaveSection(page, organizationId, 'database')
}

async function repairFileShareConnection(
  page: Page,
  organizationId: string
): Promise<void> {
  await openSectionEditor(page, 'fileShare')

  const safeOrgId = organizationId.replace(/[^a-zA-Z0-9]/g, '-')
  await fillFieldByKey(
    page,
    FIELD_KEYS.fileShare.smbPath,
    `\\\\files.repaired-${safeOrgId}.example.com\\ehr_share`
  )
  await fillFieldByKey(page, FIELD_KEYS.fileShare.username, 'repair_smb_user')
  await fillFieldByKey(
    page,
    FIELD_KEYS.fileShare.password,
    'RepairSmbPassword1!'
  )

  await testAndSaveSection(page, organizationId, 'fileShare')
}

test('repairs missing SQL, missing SMB, and missing both connection states', async ({
  page,
  request
}) => {
  await switchScenario(request, SCENARIOS.missingConnections)

  await page.goto('/ehr-connection/2')
  await expect(
    page.getByRole('heading', { name: 'EHR Connection' })
  ).toBeVisible()
  await expect(getConnectionErrorBanner(page)).toBeVisible()

  const beforeById = await getOrganizationsById(request)

  expect(
    getOrganizationOrThrow(beforeById, ORGANIZATION_IDS.missingSql).status
  ).toBe('error')
  expect(
    getOrganizationOrThrow(beforeById, ORGANIZATION_IDS.missingSmb).status
  ).toBe('error')
  expect(
    getOrganizationOrThrow(beforeById, ORGANIZATION_IDS.missingBoth).status
  ).toBe('error')

  expect(
    getConnectionTypes(
      getOrganizationOrThrow(beforeById, ORGANIZATION_IDS.complete)
    )
  ).toEqual(expect.arrayContaining(['sql', 'smb']))

  expect(
    getConnectionTypes(
      getOrganizationOrThrow(beforeById, ORGANIZATION_IDS.missingSql)
    )
  ).toEqual(['smb'])

  expect(
    getConnectionTypes(
      getOrganizationOrThrow(beforeById, ORGANIZATION_IDS.missingSmb)
    )
  ).toEqual(['sql'])

  expect(
    getConnectionTypes(
      getOrganizationOrThrow(beforeById, ORGANIZATION_IDS.missingBoth)
    )
  ).toEqual([])

  await openOrganizationDrawer(page, ORGANIZATION_IDS.missingSql)
  await expectEmptyEditablePasswordField(page, FIELD_KEYS.database.password)
  await repairDatabaseConnection(page, ORGANIZATION_IDS.missingSql)

  await openOrganizationDrawer(page, ORGANIZATION_IDS.missingSmb)
  await expectEmptyEditablePasswordField(page, FIELD_KEYS.fileShare.password)
  await repairFileShareConnection(page, ORGANIZATION_IDS.missingSmb)

  await openOrganizationDrawer(page, ORGANIZATION_IDS.missingBoth)
  await repairDatabaseConnection(page, ORGANIZATION_IDS.missingBoth)
  await repairFileShareConnection(page, ORGANIZATION_IDS.missingBoth)

  const afterById = await getOrganizationsById(request)

  for (const organizationId of [
    ORGANIZATION_IDS.complete,
    ORGANIZATION_IDS.missingSql,
    ORGANIZATION_IDS.missingSmb,
    ORGANIZATION_IDS.missingBoth
  ]) {
    const organization = getOrganizationOrThrow(afterById, organizationId)
    const types = getConnectionTypes(organization)

    expect(types).toEqual(expect.arrayContaining(['sql', 'smb']))
    expect(types).toHaveLength(2)
    expect(organization.connection_ids ?? []).toHaveLength(2)
    expect(organization.status).toBe('healthy')
    expect(organization.error_code).toBeUndefined()
  }

  await expect(getConnectionErrorBanner(page)).toHaveCount(0)
})
