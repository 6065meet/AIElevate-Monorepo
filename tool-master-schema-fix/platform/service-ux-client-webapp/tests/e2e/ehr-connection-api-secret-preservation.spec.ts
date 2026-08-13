import { expect, type Page, type Request, test } from '@playwright/test'
import { switchScenario } from './helpers/fakeScenarios'

/**
 * AI-15058: editing an API connection (Athena/Paragon) must work like the
 * database/fileshare connections — changing the Client ID (or Base URL) and
 * hitting "Test and Save" must not demand the Client Secret again.
 *
 * The contract proven here is the wire shape: with the secret field locked,
 * both the partial test and the save send the OAuth2 auth object WITHOUT
 * `client_secret`, and the stored secret survives the update (the fake API
 * mirrors the middleware's stored-credential merge). Before the fix, the
 * same flow dead-ended in a "This field is required" validation error and
 * no request was ever sent.
 */

const SCENARIO = 'ehr-connection-api-secret-preservation'
const ORGANIZATION_ID = 'org-api-secret-athena'
const CONNECTION_ID = 'conn-api-secret-athena'

const STORED_CLIENT_ID = 'stored-athena-client-id'
const STORED_CLIENT_SECRET = 'fake-stored-athena-client-secret'
const UPDATED_CLIENT_ID = 'rotated-athena-client-id'
const UPDATED_CLIENT_SECRET = 'rotated-athena-client-secret'

const MASKED_SECRET_DISPLAY = '••••••••'

const FIELD_KEYS = {
  clientId: 'edit-organization-modal-api-connect-client-id-field',
  clientSecret: 'edit-organization-modal-api-connect-client-secret-field',
  clientSecretLockToggle:
    'edit-organization-modal-api-connect-client-secret-lock-toggle',
  connectionError: 'edit-organization-modal-api-connect-connection-error'
} as const

const SECTION_KEYS = {
  edit: 'edit-apiConnection',
  // The drawer footer renders one consolidated Save/Test & Save button for
  // every currently open section, so its key is fixed rather than per-section.
  save: 'save'
} as const

interface AuthPayload {
  type?: string
  token_url?: string
  client_id?: string
  client_secret?: string
}

interface ConnectionUpdatePayload {
  config?: {
    auth?: AuthPayload
  }
}

function getDrawer(page: Page) {
  return page.getByRole('dialog', { name: 'Drawer' })
}

function getFieldInput(page: Page, testIdKey: string) {
  return getDrawer(page)
    .locator(`[data-testid-key="${testIdKey}"]`)
    .first()
    .locator('input')
    .first()
}

async function openApiConnectionEditor(page: Page): Promise<void> {
  await page.goto(`/ehr-connection/2/organization/${ORGANIZATION_ID}/edit`)
  const drawer = getDrawer(page)
  await expect(drawer).toBeVisible()

  await drawer.locator(`[data-testid-key="${SECTION_KEYS.edit}"]`).click()
  await expect(
    drawer.locator(`[data-testid-key="${SECTION_KEYS.save}"]`)
  ).toBeVisible()
}

function isPartialTestRequest(request: Request): boolean {
  return (
    request.method() === 'PATCH' &&
    request.url().includes(`/connections/test-connection/${CONNECTION_ID}`)
  )
}

function isSaveRequest(request: Request): boolean {
  return (
    request.method() === 'PATCH' &&
    !request.url().includes('/test-connection/') &&
    request.url().includes(`/connections/${CONNECTION_ID}`)
  )
}

async function testAndSave(page: Page): Promise<{
  testBody: ConnectionUpdatePayload
  saveBody: ConnectionUpdatePayload
}> {
  const drawer = getDrawer(page)

  const waitForTestRequest = page.waitForRequest(isPartialTestRequest, {
    timeout: 30_000
  })
  const waitForSaveRequest = page.waitForRequest(isSaveRequest, {
    timeout: 30_000
  })
  // Save handlers refetch organizations to refresh route-level status state.
  const waitForOrganizationsRefresh = page.waitForResponse(
    response =>
      response.request().method() === 'GET' &&
      response.url().includes('/api/organizations/all') &&
      response.ok(),
    { timeout: 30_000 }
  )

  await drawer.locator(`[data-testid-key="${SECTION_KEYS.save}"]`).click()

  const [testRequest, saveRequest] = await Promise.all([
    waitForTestRequest,
    waitForSaveRequest,
    waitForOrganizationsRefresh
  ])

  // The section returns to read-only mode after a successful test-and-save.
  await expect(
    drawer.locator(`[data-testid-key="${SECTION_KEYS.edit}"]`)
  ).toBeVisible()
  await expect(
    drawer.locator(`[data-testid-key="${FIELD_KEYS.connectionError}"]`)
  ).toHaveCount(0)

  return {
    testBody: testRequest.postDataJSON(),
    saveBody: saveRequest.postDataJSON()
  }
}

async function getStoredAuth(page: Page): Promise<AuthPayload> {
  const response = await page.request.get('/api/organizations/all')
  expect(response.ok()).toBeTruthy()
  const payload = await response.json()
  const organizations = Array.isArray(payload) ? payload : (payload?.data ?? [])
  const organization = organizations.find(
    (item: { id?: string }) => item?.id === ORGANIZATION_ID
  )
  expect(organization).toBeTruthy()
  const connection = (organization.connections ?? []).find(
    (item: { id?: string }) => item?.id === CONNECTION_ID
  )
  expect(connection).toBeTruthy()
  const auth: AuthPayload = connection.config.auth
  return auth
}

test.describe('API connection secret preservation (AI-15058)', () => {
  test.beforeEach(async ({ page, request }) => {
    await switchScenario(request, SCENARIO)
    await openApiConnectionEditor(page)
  })

  test('edits the Client ID and test-and-saves without touching the locked Client Secret', async ({
    page
  }) => {
    const clientIdInput = getFieldInput(page, FIELD_KEYS.clientId)
    const clientSecretInput = getFieldInput(page, FIELD_KEYS.clientSecret)

    // Stored credentials are loaded: clientId prefilled, secret locked+masked.
    await expect(clientIdInput).toHaveValue(STORED_CLIENT_ID)
    await expect(clientSecretInput).toBeDisabled()
    await expect(clientSecretInput).toHaveValue(MASKED_SECRET_DISPLAY)

    await clientIdInput.fill(UPDATED_CLIENT_ID)

    // The secret stays locked — the pre-fix bug forced an unlock + re-entry here.
    await expect(clientSecretInput).toBeDisabled()

    const { testBody, saveBody } = await testAndSave(page)

    // The regression the old code produced: a required-field error and no request.
    await expect(
      getDrawer(page).getByText('This field is required')
    ).toHaveCount(0)

    // Both the test and the save carry auth WITHOUT the secret; the backend
    // merges the stored secret in (middleware contract, mirrored by fake mode).
    for (const body of [testBody, saveBody]) {
      const auth = body.config?.auth
      expect(auth?.type).toBe('oauth2_client_credentials')
      expect(auth?.client_id).toBe(UPDATED_CLIENT_ID)
      expect(auth?.token_url).toBe(
        'https://api.preview.platform.athenahealth.com/oauth2/v1/token'
      )
      expect(auth).not.toHaveProperty('client_secret')
    }

    // The persisted connection has the new client_id AND the preserved secret.
    const storedAuth = await getStoredAuth(page)
    expect(storedAuth.client_id).toBe(UPDATED_CLIENT_ID)
    expect(storedAuth.client_secret).toBe(STORED_CLIENT_SECRET)
  })

  test('still sends a new secret when the field is explicitly unlocked', async ({
    page
  }) => {
    const drawer = getDrawer(page)
    const clientSecretInput = getFieldInput(page, FIELD_KEYS.clientSecret)

    await drawer
      .locator(`[data-testid-key="${FIELD_KEYS.clientSecretLockToggle}"]`)
      .click()
    await expect(clientSecretInput).toBeEnabled()
    await clientSecretInput.fill(UPDATED_CLIENT_SECRET)

    const { testBody, saveBody } = await testAndSave(page)

    for (const body of [testBody, saveBody]) {
      const auth = body.config?.auth
      expect(auth?.client_id).toBe(STORED_CLIENT_ID)
      expect(auth?.client_secret).toBe(UPDATED_CLIENT_SECRET)
    }

    const storedAuth = await getStoredAuth(page)
    expect(storedAuth.client_secret).toBe(UPDATED_CLIENT_SECRET)
  })
})
