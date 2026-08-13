import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'
import { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import { ApiConnectionFormEntity } from '@/src/entities/ApiConnectionFormEntity'
import { OrganizationEntity } from '@/src/entities/OrganizationEntity'
import { FormValidationError } from '@/src/errors/FormValidationError'
import { createTestContext } from '@/src/test/createTestContext'
import {
  createEhrConnectionRowData,
  type EhrConnectionRowData
} from '../EhrConnectionRowData'
import { UpsertApiConnectionFormStore } from '../UpsertApiConnectionFormStore'

// --------------------------------------------------------------------------
// Test constants
// --------------------------------------------------------------------------

const ORG_ID = 'org-1'
const API_CONNECTION_ID = 'conn-api-1'
const SQL_CONNECTION_ID = 'conn-sql-1'
const VALID_BASE_URL = 'https://api.preview.platform.athenahealth.com/v1/195900'
const VALID_CLIENT_ID = 'athena-client-id-abc123'
const VALID_CLIENT_SECRET = 'athena-client-secret-abc123'
const VALID_TOKEN_URL = `${new URL(VALID_BASE_URL).origin}/oauth2/v1/token`
const NOT_SPECIFIED_LABEL = 'Not Specified'

const ATHENA_TEST_PROBE = {
  path: 'ping',
  method: 'GET',
  timeout_seconds: 10,
  expected_statuses: [200, 201, 202, 204]
}

const VALID_ENTITY = new ApiConnectionFormEntity({
  url: VALID_BASE_URL,
  auth: { type: 'oauth2_client_credentials', client_id: VALID_CLIENT_ID }
})

// A pre-migration connection still using the legacy bearer-token auth —
// clientId is never populated for these (see ApiConnectionFormEntity).
const LEGACY_BEARER_ENTITY = new ApiConnectionFormEntity({
  url: VALID_BASE_URL,
  auth: { type: 'bearer' }
})

const EXISTING_API_CONNECTION: ConnectionDomain.ConnectionGetResponse = {
  id: API_CONNECTION_ID,
  name: 'Athena API Connection',
  type: 'api' as const,
  frequency: 'daily' as const,
  config: {
    type: 'api' as const,
    url: VALID_BASE_URL,
    auth: { type: 'none' as const }
  },
  error: null,
  last_processed_at: null,
  created_at: '2024-01-01T00:00:00Z',
  updated_at: null
}

const EXISTING_SQL_CONNECTION: ConnectionDomain.ConnectionGetResponse = {
  id: SQL_CONNECTION_ID,
  name: 'Next Gen Connection',
  type: 'sql' as const,
  frequency: 'daily' as const,
  config: {
    type: 'sql' as const,
    host: 'db.example.com',
    port: 1433,
    user: 'app_user',
    database: 'claims_db'
  },
  error: null,
  last_processed_at: null,
  created_at: '2024-01-01T00:00:00Z',
  updated_at: null
}

// --------------------------------------------------------------------------
// Helpers
// --------------------------------------------------------------------------

function buildMockOrg(
  overrides: Partial<OrganizationDomain.OrganizationSummaryGetResponse> = {}
): EhrConnectionRowData {
  const organizationData =
    OrganizationDomain.validators.OrganizationSummaryGetResponseSchema.parse({
      id: ORG_ID,
      name: 'Test Org',
      description: '',
      ehr_vendor_id: 'athena',
      administrators: ['admin@example.com'],
      notes: false,
      status: 'healthy',
      created_at: '2024-01-01T00:00:00Z',
      updated_at: '2024-01-01T00:00:00Z',
      connection_id: API_CONNECTION_ID,
      connection_ids: [API_CONNECTION_ID],
      connection: EXISTING_API_CONNECTION,
      connections: [EXISTING_API_CONNECTION],
      ...overrides
    })

  return createEhrConnectionRowData(
    OrganizationEntity.fromApiData(organizationData),
    NOT_SPECIFIED_LABEL
  )
}

// An Athena org that is missing its API connection (only an unrelated SQL
// connection is present), exercising the create/attach edit path.
function buildMockOrgMissingApiConnection(): EhrConnectionRowData {
  return buildMockOrg({
    connection_id: SQL_CONNECTION_ID,
    connection_ids: [SQL_CONNECTION_ID],
    connection: EXISTING_SQL_CONNECTION,
    connections: [EXISTING_SQL_CONNECTION]
  })
}

// --------------------------------------------------------------------------
// Tests
// --------------------------------------------------------------------------

describe('UpsertApiConnectionFormStore', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll()
  })

  /**
   * Creates store + environment ready for a given scenario.
   *
   * - Spies are configured BEFORE createStores() per testing guidelines.
   * - Mock API responses are optional; omit for tests that don't call async methods.
   */
  interface SetupOptions {
    mode?: 'create' | 'edit'
    orgId?: string
    entity?: ApiConnectionFormEntity
    mockOrgs?: EhrConnectionRowData[]
    partialTestResponse?: {
      success: boolean
      message: string
      error?: string
    }
    postTestResponse?: {
      success: boolean
      message: string
      error?: string
    }
    saveResponse?: Record<string, unknown>
    updateOrganizationResponse?: Record<string, unknown>
  }

  function setup({
    mode = 'create',
    orgId = ORG_ID,
    entity = VALID_ENTITY,
    mockOrgs = mode === 'edit' ? [buildMockOrg()] : [],
    partialTestResponse,
    postTestResponse,
    saveResponse,
    updateOrganizationResponse
  }: SetupOptions = {}) {
    const environment = testContext.createEnvironment()

    if (partialTestResponse) {
      environment.spies.restService
        .spyFor('testConnectionWithPartialUpdate')
        .mockResolvedValue(partialTestResponse)
    }
    if (postTestResponse) {
      environment.spies.restService
        .spyFor('postTestConnection')
        .mockResolvedValue(postTestResponse)
    }
    if (saveResponse) {
      environment.spies.restService
        .spyFor('updateConnectionPartial')
        .mockResolvedValue(saveResponse)
    }
    if (updateOrganizationResponse) {
      environment.spies.restService
        .spyFor('updateOrganization')
        .mockResolvedValue(updateOrganizationResponse)
    }

    const { rootStore, organizationsStore, ehrConnectionStore } =
      testContext.createStores()
    vi.spyOn(organizationsStore, 'refetchOrganizations').mockResolvedValue(
      undefined
    )

    ehrConnectionStore.setClientSideRowData(mockOrgs)
    const store = new UpsertApiConnectionFormStore(
      rootStore,
      ehrConnectionStore
    )

    if (mode === 'edit') {
      store.initializeFromEntity(orgId, entity)
    }

    return {
      store,
      environment,
      organizationsStore,
      spies: environment.spies.restService
    }
  }

  // -----------------------------------------------------------------------
  // Initial state (create mode)
  // -----------------------------------------------------------------------

  describe('initial state (create mode)', () => {
    it('is not in edit mode', () => {
      const { store } = setup({ mode: 'create' })
      expect(store.isEditMode).toBe(false)
    })

    it('token is required', () => {
      const { store } = setup({ mode: 'create' })
      expect(store.isClientSecretRequired).toBe(true)
    })

    it('token lock toggle is not shown', () => {
      const { store } = setup({ mode: 'create' })
      expect(store.showClientSecretLockToggle).toBe(false)
    })

    it('fields are not locked', () => {
      const { store } = setup({ mode: 'create' })
      expect(store.areFieldsLocked).toBe(false)
    })

    it('form is not loading', () => {
      const { store } = setup({ mode: 'create' })
      expect(store.isFormLoading).toBe(false)
    })

    it('baseUrl and token start as empty strings (schema default)', () => {
      const { store } = setup({ mode: 'create' })
      expect(store.form.getValue('baseUrl')).toBe('')
      expect(store.form.getValue('clientSecret')).toBe('')
    })
  })

  // -----------------------------------------------------------------------
  // initializeFromEntity (edit mode)
  // -----------------------------------------------------------------------

  describe('initializeFromEntity (edit mode)', () => {
    it('sets edit mode', () => {
      const { store } = setup({ mode: 'edit' })
      expect(store.isEditMode).toBe(true)
    })

    it('marks form as initialized', () => {
      const { store } = setup({ mode: 'edit' })
      expect(store.isInitialized).toBe(true)
    })

    it('populates baseUrl from entity', () => {
      const { store } = setup({ mode: 'edit' })
      expect(store.form.getValue('baseUrl')).toBe(VALID_BASE_URL)
    })

    it('token starts as empty string after initialization (never pre-populated)', () => {
      const { store } = setup({ mode: 'edit' })
      expect(store.form.getValue('clientSecret')).toBe('')
    })

    it('token lock toggle is visible', () => {
      const { store } = setup({ mode: 'edit' })
      expect(store.showClientSecretLockToggle).toBe(true)
    })

    it('token field starts locked', () => {
      const { store } = setup({ mode: 'edit' })
      expect(store.isClientSecretFieldUnlocked).toBe(false)
    })

    it('token is not required while field is locked', () => {
      const { store } = setup({ mode: 'edit' })
      expect(store.isClientSecretRequired).toBe(false)
    })

    it('requires token in edit mode when API connection is missing', () => {
      const { store } = setup({
        mode: 'edit',
        mockOrgs: [buildMockOrgMissingApiConnection()]
      })

      expect(store.isConnectionMissing).toBe(true)
      expect(store.showClientSecretLockToggle).toBe(false)
      expect(store.isClientSecretRequired).toBe(true)
    })
  })

  // -----------------------------------------------------------------------
  // Token field lock / unlock lifecycle
  // -----------------------------------------------------------------------

  describe('token field lock/unlock', () => {
    it('unlockClientSecretField marks field as unlocked', () => {
      const { store } = setup({ mode: 'edit' })
      store.unlockClientSecretField()
      expect(store.isClientSecretFieldUnlocked).toBe(true)
    })

    it('unlockClientSecretField clears token to empty string', () => {
      const { store } = setup({ mode: 'edit' })
      store.unlockClientSecretField()
      expect(store.form.getValue('clientSecret')).toBe('')
    })

    it('token becomes required after unlocking', () => {
      const { store } = setup({ mode: 'edit' })
      store.unlockClientSecretField()
      expect(store.isClientSecretRequired).toBe(true)
    })

    it('lockClientSecretField reverts to locked state', () => {
      const { store } = setup({ mode: 'edit' })
      store.unlockClientSecretField()
      store.form.setValue('clientSecret', VALID_CLIENT_SECRET)
      store.lockClientSecretField()
      expect(store.isClientSecretFieldUnlocked).toBe(false)
    })

    it('lockClientSecretField clears the entered token', () => {
      const { store } = setup({ mode: 'edit' })
      store.unlockClientSecretField()
      store.form.setValue('clientSecret', VALID_CLIENT_SECRET)
      store.lockClientSecretField()
      expect(store.form.getValue('clientSecret')).toBe('')
    })

    it('token is no longer required after re-locking', () => {
      const { store } = setup({ mode: 'edit' })
      store.unlockClientSecretField()
      store.lockClientSecretField()
      expect(store.isClientSecretRequired).toBe(false)
    })

    it('token visibility resets to hidden when field is locked', () => {
      const { store } = setup({ mode: 'edit' })
      store.unlockClientSecretField()
      store.toggleClientSecretVisibility()
      expect(store.isClientSecretVisible).toBe(true)
      store.lockClientSecretField()
      expect(store.isClientSecretVisible).toBe(false)
    })

    it('token stays optional when clientId changes while the field stays locked (stored secret is preserved)', () => {
      const { store } = setup({ mode: 'edit' })
      expect(store.isClientSecretRequired).toBe(false)
      store.form.setValue('clientId', 'a-different-client-id')
      expect(store.isClientSecretFieldUnlocked).toBe(false)
      expect(store.isClientSecretRequired).toBe(false)
    })
  })

  // -----------------------------------------------------------------------
  // validateAll — conditional token requirement
  // -----------------------------------------------------------------------

  describe('validateAll', () => {
    it('fails in create mode when baseUrl is empty', () => {
      const { store } = setup({ mode: 'create' })
      store.form.setValue('clientSecret', VALID_CLIENT_SECRET)
      // baseUrl is '' (schema default) — required
      expect(store.validateAll()).toBe(false)
      expect(store.form.isInvalid('baseUrl')).toBe(true)
      // The "required" message must win over the "invalid URL" message an
      // empty string also fails — otherwise the field reads as malformed
      // input rather than a missing required field.
      expect(store.form.getErrorMessage('baseUrl')).toBe('Base URL is required')
    })

    it('fails in create mode when baseUrl is not a valid URL', () => {
      const { store } = setup({ mode: 'create' })
      store.form.setValue('baseUrl', 'not-a-url')
      store.form.setValue('clientSecret', VALID_CLIENT_SECRET)
      expect(store.validateAll()).toBe(false)
      expect(store.form.isInvalid('baseUrl')).toBe(true)
    })

    it('fails in create mode when token is empty', () => {
      const { store } = setup({ mode: 'create' })
      store.form.setValue('baseUrl', VALID_BASE_URL)
      // token is '' (schema default) — required in create mode
      expect(store.validateAll()).toBe(false)
    })

    it('fails in create mode when clientId is empty', () => {
      const { store } = setup({ mode: 'create' })
      store.form.setValue('baseUrl', VALID_BASE_URL)
      store.form.setValue('clientSecret', VALID_CLIENT_SECRET)
      // clientId is '' (schema default) — unconditionally required
      expect(store.validateAll()).toBe(false)
    })

    it('passes in create mode when baseUrl, clientId, and clientSecret are filled', () => {
      const { store } = setup({ mode: 'create' })
      store.form.setValue('baseUrl', VALID_BASE_URL)
      store.form.setValue('clientId', VALID_CLIENT_ID)
      store.form.setValue('clientSecret', VALID_CLIENT_SECRET)
      expect(store.validateAll()).toBe(true)
    })

    it('passes in edit mode with locked token — empty string default is ignored', () => {
      const { store } = setup({ mode: 'edit' })
      expect(store.validateAll()).toBe(true)
    })

    it('fails in edit mode when token is unlocked but still empty', () => {
      const { store } = setup({ mode: 'edit' })
      store.unlockClientSecretField()
      expect(store.validateAll()).toBe(false)
    })

    it('passes in edit mode when token is unlocked and has a value', () => {
      const { store } = setup({ mode: 'edit' })
      store.unlockClientSecretField()
      store.form.setValue('clientSecret', VALID_CLIENT_SECRET)
      expect(store.validateAll()).toBe(true)
    })

    it('setting error on token field makes it invalid', () => {
      const { store } = setup({ mode: 'edit' })
      store.unlockClientSecretField()
      store.validateAll() // triggers required error
      expect(store.form.isInvalid('clientSecret')).toBe(true)
    })

    it('passes in edit mode when clientId changed with the secret still locked (stored secret is preserved)', () => {
      const { store } = setup({ mode: 'edit' })
      store.form.setValue('clientId', 'a-different-client-id')
      expect(store.isClientSecretRequired).toBe(false)
      expect(store.validateAll()).toBe(true)
    })

    it('fails in edit mode when clientId is blanked on a connection with stored credentials', () => {
      const { store } = setup({ mode: 'edit' })
      store.form.setValue('clientId', '')
      // Auth (minus the locked secret) is always sent for stored-OAuth2
      // connections, so client_id must stay non-empty.
      expect(store.isClientIdRequired).toBe(true)
      expect(store.validateAll()).toBe(false)
      expect(store.form.isInvalid('clientId')).toBe(true)
    })

    it('passes in edit mode when clientId changed and the secret was supplied', () => {
      const { store } = setup({ mode: 'edit' })
      store.form.setValue('clientId', 'a-different-client-id')
      store.unlockClientSecretField()
      store.form.setValue('clientSecret', VALID_CLIENT_SECRET)
      expect(store.validateAll()).toBe(true)
    })

    it('passes in edit mode when the baseUrl host changed with the secret still locked', () => {
      const { store } = setup({ mode: 'edit' })
      store.form.setValue(
        'baseUrl',
        'https://api.platform.athenahealth.com/v1/195900'
      )
      // The freshly derived token_url travels in the auth object without the
      // secret; the middleware merges the stored secret back in.
      expect(store.isClientSecretRequired).toBe(false)
      expect(store.validateAll()).toBe(true)
    })

    it('passes in edit mode when only the baseUrl path changed (same host)', () => {
      const { store } = setup({ mode: 'edit' })
      store.form.setValue(
        'baseUrl',
        'https://api.preview.platform.athenahealth.com/v1/999999'
      )
      expect(store.isClientSecretRequired).toBe(false)
      expect(store.validateAll()).toBe(true)
    })

    it('passes in edit mode when the baseUrl host changed and the secret was supplied', () => {
      const { store } = setup({ mode: 'edit' })
      store.form.setValue(
        'baseUrl',
        'https://api.platform.athenahealth.com/v1/195900'
      )
      store.unlockClientSecretField()
      store.form.setValue('clientSecret', VALID_CLIENT_SECRET)
      expect(store.validateAll()).toBe(true)
    })
  })

  // -----------------------------------------------------------------------
  // Legacy (pre-OAuth2) connections — blank clientId must not block
  // unrelated edits, but must be required once auth details are touched.
  // -----------------------------------------------------------------------

  describe('legacy bearer-auth connections', () => {
    it('loads with an empty clientId', () => {
      const { store } = setup({ mode: 'edit', entity: LEGACY_BEARER_ENTITY })
      expect(store.form.getValue('clientId')).toBe('')
    })

    it('clientId is not required while untouched', () => {
      const { store } = setup({ mode: 'edit', entity: LEGACY_BEARER_ENTITY })
      expect(store.isClientIdRequired).toBe(false)
    })

    it('allows saving an unrelated baseUrl change without providing clientId', async () => {
      const { store, spies } = setup({
        mode: 'edit',
        entity: LEGACY_BEARER_ENTITY,
        saveResponse: { id: API_CONNECTION_ID }
      })
      const saveSpy = spies.spyFor('updateConnectionPartial')

      store.form.setValue(
        'baseUrl',
        'https://api.platform.athenahealth.com/v1/999'
      )
      await store.save()

      expect(saveSpy).toHaveBeenCalledTimes(1)
      const [, updateRequest] = saveSpy.mock.calls[0]
      expect(updateRequest.config).not.toHaveProperty('auth')
    })

    it('requires clientId once the admin unlocks the secret to migrate credentials', () => {
      const { store } = setup({ mode: 'edit', entity: LEGACY_BEARER_ENTITY })
      store.unlockClientSecretField()
      expect(store.isClientIdRequired).toBe(true)
    })

    it('requires the secret when a clientId is first typed on a legacy connection (no stored secret to preserve)', () => {
      const { store } = setup({ mode: 'edit', entity: LEGACY_BEARER_ENTITY })
      store.form.setValue('clientId', VALID_CLIENT_ID)
      expect(store.isClientSecretRequired).toBe(true)
      expect(store.validateAll()).toBe(false)
    })

    it('fails validation when the secret is unlocked but clientId is still blank', () => {
      const { store } = setup({ mode: 'edit', entity: LEGACY_BEARER_ENTITY })
      store.unlockClientSecretField()
      store.form.setValue('clientSecret', VALID_CLIENT_SECRET)
      expect(store.validateAll()).toBe(false)
      expect(store.form.isInvalid('clientId')).toBe(true)
    })

    it('passes validation and migrates auth once both clientId and clientSecret are supplied', async () => {
      const { store, spies } = setup({
        mode: 'edit',
        entity: LEGACY_BEARER_ENTITY,
        saveResponse: { id: API_CONNECTION_ID }
      })
      const saveSpy = spies.spyFor('updateConnectionPartial')

      store.form.setValue('clientId', VALID_CLIENT_ID)
      store.unlockClientSecretField()
      store.form.setValue('clientSecret', VALID_CLIENT_SECRET)
      await store.save()

      expect(saveSpy).toHaveBeenCalledTimes(1)
      const [, updateRequest] = saveSpy.mock.calls[0]
      expect(updateRequest.config.auth).toMatchObject({
        type: 'oauth2_client_credentials',
        client_id: VALID_CLIENT_ID,
        client_secret: VALID_CLIENT_SECRET
      })
    })
  })

  // -----------------------------------------------------------------------
  // getApiConfig — oauth2_client_credentials auth omission + probe/headers
  // -----------------------------------------------------------------------

  describe('getApiConfig', () => {
    it('includes auth without client_secret when the secret is omitted and the connection has stored credentials', () => {
      const { store } = setup({ mode: 'edit' })
      const config = store.getApiConfig(undefined)
      expect(config.auth).toEqual({
        type: 'oauth2_client_credentials',
        token_url: VALID_TOKEN_URL,
        client_id: VALID_CLIENT_ID,
        token_endpoint_auth_method: 'client_secret_basic'
      })
      expect(config.auth).not.toHaveProperty('client_secret')
    })

    it('omits the auth key entirely for a legacy connection when clientSecret is undefined', () => {
      const { store } = setup({ mode: 'edit', entity: LEGACY_BEARER_ENTITY })
      const config = store.getApiConfig(undefined)
      expect('auth' in config).toBe(false)
    })

    it('omits the auth key entirely in create mode when clientSecret is undefined', () => {
      const { store } = setup({ mode: 'create' })
      const config = store.getApiConfig(undefined)
      expect('auth' in config).toBe(false)
    })

    it('includes oauth2_client_credentials auth with a token_url derived from baseUrl when provided', () => {
      const { store } = setup({ mode: 'edit' })
      const config = store.getApiConfig(VALID_CLIENT_SECRET)
      expect(config.auth).toEqual({
        type: 'oauth2_client_credentials',
        token_url: VALID_TOKEN_URL,
        client_id: VALID_CLIENT_ID,
        client_secret: VALID_CLIENT_SECRET,
        token_endpoint_auth_method: 'client_secret_basic'
      })
    })

    it('builds url, json header, and the Athena /ping probe', () => {
      const { store } = setup({ mode: 'edit' })
      const config = store.getApiConfig(undefined)
      expect(config.type).toBe('api')
      expect(config.url).toBe(VALID_BASE_URL)
      expect(config.headers).toEqual({ Accept: 'application/json' })
      expect(config.test).toEqual(ATHENA_TEST_PROBE)
    })
  })

  // -----------------------------------------------------------------------
  // baseUrl host changes — the derived token_url is re-sent inside the auth
  // object on every test/save so it can never go stale (pointing at the old
  // host), whether or not the secret is unlocked
  // -----------------------------------------------------------------------

  describe('token_url derivation on baseUrl host change', () => {
    const PRODUCTION_BASE_URL =
      'https://api.platform.athenahealth.com/v1/195900'

    it('getApiConfig emits the token_url derived from the new host while the secret stays locked', () => {
      const { store } = setup({ mode: 'edit' })
      store.form.setValue('baseUrl', PRODUCTION_BASE_URL)

      const config = store.getApiConfig(undefined)
      expect(config.auth).toMatchObject({
        type: 'oauth2_client_credentials',
        token_url: `${new URL(PRODUCTION_BASE_URL).origin}/oauth2/v1/token`
      })
      expect(config.auth).not.toHaveProperty('client_secret')
    })

    it('getApiConfig emits the token_url derived from the new host once the secret is supplied', () => {
      const { store } = setup({ mode: 'edit' })
      store.form.setValue('baseUrl', PRODUCTION_BASE_URL)
      store.unlockClientSecretField()
      store.form.setValue('clientSecret', VALID_CLIENT_SECRET)

      const config = store.getApiConfig(VALID_CLIENT_SECRET)
      expect(config.auth).toMatchObject({
        type: 'oauth2_client_credentials',
        token_url: `${new URL(PRODUCTION_BASE_URL).origin}/oauth2/v1/token`
      })
    })
  })

  // -----------------------------------------------------------------------
  // testConnection — partial-update vs full test + token handling
  // -----------------------------------------------------------------------

  describe('testConnection', () => {
    it('uses testConnectionWithPartialUpdate and sends auth without the secret when token locked in edit mode', async () => {
      const { store, spies } = setup({
        mode: 'edit',
        partialTestResponse: { success: true, message: '' }
      })
      const partialSpy = spies.spyFor('testConnectionWithPartialUpdate')

      expect(store.isClientSecretFieldUnlocked).toBe(false)
      const result = await store.testConnection()

      expect(result).toBe(true)
      expect(partialSpy).toHaveBeenCalledTimes(1)
      const callArg = partialSpy.mock.calls[0][0]
      expect(callArg.connectionId).toBe(API_CONNECTION_ID)
      // Auth travels without the secret; the middleware merges the stored one
      expect(callArg.partialUpdate.config.auth).toEqual({
        type: 'oauth2_client_credentials',
        token_url: VALID_TOKEN_URL,
        client_id: VALID_CLIENT_ID,
        token_endpoint_auth_method: 'client_secret_basic'
      })
      expect(callArg.partialUpdate.config.auth).not.toHaveProperty(
        'client_secret'
      )
    })

    it('uses testConnectionWithPartialUpdate and includes the new token when unlocked', async () => {
      const { store, spies } = setup({
        mode: 'edit',
        partialTestResponse: { success: true, message: '' }
      })
      const postSpy = spies.spyFor('postTestConnection')
      const partialSpy = spies.spyFor('testConnectionWithPartialUpdate')

      store.unlockClientSecretField()
      store.form.setValue('clientSecret', VALID_CLIENT_SECRET)
      await store.testConnection()

      expect(partialSpy).toHaveBeenCalledTimes(1)
      expect(postSpy).not.toHaveBeenCalled()
      const callArg = partialSpy.mock.calls[0][0]
      expect(callArg.connectionId).toBe(API_CONNECTION_ID)
      expect(callArg.partialUpdate.config.auth).toEqual({
        type: 'oauth2_client_credentials',
        token_url: VALID_TOKEN_URL,
        client_id: VALID_CLIENT_ID,
        client_secret: VALID_CLIENT_SECRET,
        token_endpoint_auth_method: 'client_secret_basic'
      })
    })

    it('uses postTestConnection when the API connection is missing in edit mode', async () => {
      const { store, spies } = setup({
        mode: 'edit',
        mockOrgs: [buildMockOrgMissingApiConnection()],
        postTestResponse: { success: true, message: '' }
      })
      const postSpy = spies.spyFor('postTestConnection')
      const partialSpy = spies.spyFor('testConnectionWithPartialUpdate')

      store.form.setValue('clientSecret', VALID_CLIENT_SECRET)
      await store.testConnection()

      expect(postSpy).toHaveBeenCalledTimes(1)
      expect(partialSpy).not.toHaveBeenCalled()
      expect(store.connectionTestSuccess).toBe(true)
    })

    it('uses postTestConnection and includes the client credentials in create mode', async () => {
      const { store, spies } = setup({
        mode: 'create',
        postTestResponse: { success: true, message: '' }
      })
      const postSpy = spies.spyFor('postTestConnection')

      store.form.setValue('baseUrl', VALID_BASE_URL)
      store.form.setValue('clientId', VALID_CLIENT_ID)
      store.form.setValue('clientSecret', VALID_CLIENT_SECRET)
      await store.testConnection()

      expect(postSpy).toHaveBeenCalledTimes(1)
      const callArg = postSpy.mock.calls[0][0]
      expect(callArg.config.auth).toEqual({
        type: 'oauth2_client_credentials',
        token_url: VALID_TOKEN_URL,
        client_id: VALID_CLIENT_ID,
        client_secret: VALID_CLIENT_SECRET,
        token_endpoint_auth_method: 'client_secret_basic'
      })
      expect(callArg.config.test).toEqual(ATHENA_TEST_PROBE)
    })

    it('sets connectionTestSuccess true on API success', async () => {
      const { store } = setup({
        mode: 'edit',
        partialTestResponse: { success: true, message: '' }
      })
      await store.testConnection()
      expect(store.connectionTestSuccess).toBe(true)
      expect(store.connectionTestError).toBe(false)
    })

    it('clears stale persisted error after a successful edit test', async () => {
      const { store } = setup({
        mode: 'edit',
        partialTestResponse: { success: true, message: '' }
      })

      store.setPersistedConnectionError('Old API auth error')
      expect(store.connectionTestError).toBe(true)

      await store.testConnection()

      expect(store.connectionTestSuccess).toBe(true)
      expect(store.connectionTestError).toBe(false)
    })

    it('sets connectionTestError true on API failure', async () => {
      const { store } = setup({
        mode: 'edit',
        partialTestResponse: { success: false, message: 'Connection refused' }
      })
      await store.testConnection()
      expect(store.connectionTestSuccess).toBe(false)
      expect(store.connectionTestError).toBe(true)
      expect(store.connectionTestErrorMessage).toBe('Connection refused')
    })

    it('uses detailed API error payload when present on API failure', async () => {
      const { store } = setup({
        mode: 'edit',
        partialTestResponse: {
          success: false,
          message: 'Connection failed',
          error: '{"type":"Unauthenticated","error":"Invalid bearer token"}'
        }
      })

      await store.testConnection()

      expect(store.connectionTestError).toBe(true)
      expect(store.connectionTestErrorMessage).toContain('Unauthenticated')
      expect(store.connectionTestErrorMessage).toContain('Invalid bearer token')
    })

    it('extracts detailed response payload when the request throws a 401 error', async () => {
      const { store, spies } = setup({ mode: 'edit' })

      spies.spyFor('testConnectionWithPartialUpdate').mockRejectedValue(
        Object.assign(new Error('Request failed with status code 401'), {
          isFetchClientError: true,
          response: {
            status: 401,
            statusText: 'Unauthorized',
            data: {
              type: 'Unauthenticated',
              error: 'Invalid bearer token'
            }
          }
        })
      )

      await store.testConnection()

      expect(store.connectionTestSuccess).toBe(false)
      expect(store.connectionTestError).toBe(true)
      expect(store.connectionTestErrorMessage).toContain('Unauthenticated')
      expect(store.connectionTestErrorMessage).toContain('Invalid bearer token')
    })

    it('returns false without calling the API when validation fails', async () => {
      const { store, spies } = setup({ mode: 'create' })
      // Missing required fields — validation will fail
      const partialSpy = spies.spyFor('testConnectionWithPartialUpdate')
      const postSpy = spies.spyFor('postTestConnection')

      const result = await store.testConnection()

      expect(result).toBe(false)
      expect(partialSpy).not.toHaveBeenCalled()
      expect(postSpy).not.toHaveBeenCalled()
    })

    it('locks fields after a successful test in create mode', async () => {
      const { store } = setup({
        mode: 'create',
        postTestResponse: { success: true, message: '' }
      })
      store.form.setValue('baseUrl', VALID_BASE_URL)
      store.form.setValue('clientId', VALID_CLIENT_ID)
      store.form.setValue('clientSecret', VALID_CLIENT_SECRET)
      await store.testConnection()
      expect(store.areFieldsLocked).toBe(true)
    })

    it('does NOT lock fields after a successful test in edit mode', async () => {
      const { store } = setup({
        mode: 'edit',
        partialTestResponse: { success: true, message: '' }
      })
      await store.testConnection()
      expect(store.areFieldsLocked).toBe(false)
    })
  })

  // -----------------------------------------------------------------------
  // save — client_secret omission is the critical regression guard
  // -----------------------------------------------------------------------

  describe('save', () => {
    it('sends auth without client_secret when token field is locked', async () => {
      const { store, spies } = setup({
        mode: 'edit',
        saveResponse: { id: API_CONNECTION_ID }
      })
      const saveSpy = spies.spyFor('updateConnectionPartial')

      // Precondition: field is locked, value is the schema default ''
      expect(store.isClientSecretFieldUnlocked).toBe(false)
      expect(store.form.getValue('clientSecret')).toBe('')

      await store.save()

      expect(saveSpy).toHaveBeenCalledTimes(1)
      const [, updateRequest] = saveSpy.mock.calls[0]
      expect(updateRequest.config.auth).toEqual({
        type: 'oauth2_client_credentials',
        token_url: VALID_TOKEN_URL,
        client_id: VALID_CLIENT_ID,
        token_endpoint_auth_method: 'client_secret_basic'
      })
      expect(updateRequest.config.auth).not.toHaveProperty('client_secret')
    })

    it('includes the client credentials when field is unlocked with a value', async () => {
      const { store, spies } = setup({
        mode: 'edit',
        saveResponse: { id: API_CONNECTION_ID }
      })
      const saveSpy = spies.spyFor('updateConnectionPartial')

      store.unlockClientSecretField()
      store.form.setValue('clientSecret', VALID_CLIENT_SECRET)
      await store.save()

      expect(saveSpy).toHaveBeenCalledTimes(1)
      const [, updateRequest] = saveSpy.mock.calls[0]
      expect(updateRequest.config.auth).toEqual({
        type: 'oauth2_client_credentials',
        token_url: VALID_TOKEN_URL,
        client_id: VALID_CLIENT_ID,
        client_secret: VALID_CLIENT_SECRET,
        token_endpoint_auth_method: 'client_secret_basic'
      })
    })

    it('saves a clientId edit with the secret still locked, sending auth without client_secret', async () => {
      const { store, spies } = setup({
        mode: 'edit',
        saveResponse: { id: API_CONNECTION_ID }
      })
      const saveSpy = spies.spyFor('updateConnectionPartial')

      store.form.setValue('clientId', 'a-different-client-id')
      await store.save()

      expect(saveSpy).toHaveBeenCalledTimes(1)
      const [, updateRequest] = saveSpy.mock.calls[0]
      expect(updateRequest.config.auth).toMatchObject({
        client_id: 'a-different-client-id'
      })
      expect(updateRequest.config.auth).not.toHaveProperty('client_secret')
    })

    it('throws FormValidationError when clientId is blanked on a connection with stored credentials', async () => {
      const { store } = setup({
        mode: 'edit',
        saveResponse: { id: API_CONNECTION_ID }
      })

      store.form.setValue('clientId', '')

      await expect(store.save()).rejects.toThrow(FormValidationError)
    })

    it('includes the updated clientId once the secret is supplied', async () => {
      const { store, spies } = setup({
        mode: 'edit',
        saveResponse: { id: API_CONNECTION_ID }
      })
      const saveSpy = spies.spyFor('updateConnectionPartial')

      store.form.setValue('clientId', 'a-different-client-id')
      store.unlockClientSecretField()
      store.form.setValue('clientSecret', VALID_CLIENT_SECRET)
      await store.save()

      expect(saveSpy).toHaveBeenCalledTimes(1)
      const [, updateRequest] = saveSpy.mock.calls[0]
      expect(updateRequest.config.auth).toMatchObject({
        client_id: 'a-different-client-id'
      })
    })

    it('calls updateConnectionPartial with the correct connectionId', async () => {
      const { store, spies } = setup({
        mode: 'edit',
        saveResponse: { id: API_CONNECTION_ID }
      })
      const saveSpy = spies.spyFor('updateConnectionPartial')

      await store.save()

      const [connectionId] = saveSpy.mock.calls[0]
      expect(connectionId).toBe(API_CONNECTION_ID)
    })

    it('clears token field and resets unlock state after successful save', async () => {
      const { store } = setup({
        mode: 'edit',
        saveResponse: { id: API_CONNECTION_ID }
      })

      store.unlockClientSecretField()
      store.form.setValue('clientSecret', VALID_CLIENT_SECRET)
      await store.save()

      expect(store.form.getValue('clientSecret')).toBe('')
      expect(store.isClientSecretFieldUnlocked).toBe(false)
    })

    it('refetches organizations after successful save', async () => {
      const { store, organizationsStore } = setup({
        mode: 'edit',
        saveResponse: { id: API_CONNECTION_ID }
      })
      const refetchSpy = vi
        .spyOn(organizationsStore, 'refetchOrganizations')
        .mockResolvedValue(undefined)

      await store.save()

      expect(refetchSpy).toHaveBeenCalledTimes(1)
    })

    it('throws when saving without an organization id (create mode)', async () => {
      const { store } = setup({ mode: 'create' })
      await expect(store.save()).rejects.toThrow('Organization ID not set')
    })

    it('throws FormValidationError when token is unlocked but empty', async () => {
      const { store } = setup({ mode: 'edit' })
      store.unlockClientSecretField()
      // token is '' — validateAll() will fail

      await expect(store.save()).rejects.toThrow()
    })

    it('resets saver loading state after API error', async () => {
      const { store, spies } = setup({ mode: 'edit' })
      spies
        .spyFor('updateConnectionPartial')
        .mockRejectedValue(new Error('Network error'))

      await expect(store.save()).rejects.toThrow('Network error')
      expect(store.saver.isLoading).toBe(false)
    })

    it('uses updateOrganization to create+attach the API connection when it is missing', async () => {
      const { store, spies } = setup({
        mode: 'edit',
        mockOrgs: [buildMockOrgMissingApiConnection()],
        updateOrganizationResponse: { id: ORG_ID }
      })
      const updateOrganizationSpy = spies.spyFor('updateOrganization')
      const updateConnectionSpy = spies.spyFor('updateConnectionPartial')

      store.form.setValue('clientSecret', VALID_CLIENT_SECRET)
      await store.save()

      expect(updateOrganizationSpy).toHaveBeenCalledTimes(1)
      expect(updateConnectionSpy).not.toHaveBeenCalled()

      const [organizationId, request] = updateOrganizationSpy.mock.calls[0]
      expect(organizationId).toBe(ORG_ID)
      const apiConnection = request.connections.find(
        (c: ConnectionDomain.ConnectionUpdateData) => c.type === 'api'
      )
      expect(apiConnection).toBeDefined()
      expect(apiConnection?.config.auth).toEqual({
        type: 'oauth2_client_credentials',
        token_url: VALID_TOKEN_URL,
        client_id: VALID_CLIENT_ID,
        client_secret: VALID_CLIENT_SECRET,
        token_endpoint_auth_method: 'client_secret_basic'
      })
    })
  })

  // -----------------------------------------------------------------------
  // hasChanges
  // -----------------------------------------------------------------------

  describe('hasChanges', () => {
    it('is false immediately after initialization', () => {
      const { store } = setup({ mode: 'edit' })
      expect(store.hasChanges).toBe(false)
    })

    it('is true when baseUrl is changed', () => {
      const { store } = setup({ mode: 'edit' })
      store.form.setValue('baseUrl', 'https://api.example.com/v1/999')
      expect(store.hasChanges).toBe(true)
    })

    it('is false when token field is locked, even though value is empty string', () => {
      const { store } = setup({ mode: 'edit' })
      expect(store.hasChanges).toBe(false)
    })

    it('is false when token is unlocked but nothing has been typed', () => {
      const { store } = setup({ mode: 'edit' })
      store.unlockClientSecretField()
      expect(store.hasChanges).toBe(false)
    })

    it('is true when token is unlocked and has a value', () => {
      const { store } = setup({ mode: 'edit' })
      store.unlockClientSecretField()
      store.form.setValue('clientSecret', VALID_CLIENT_SECRET)
      expect(store.hasChanges).toBe(true)
    })
  })

  // -----------------------------------------------------------------------
  // Token visibility toggle
  // -----------------------------------------------------------------------

  describe('toggleClientSecretVisibility', () => {
    it('starts hidden', () => {
      const { store } = setup()
      expect(store.isClientSecretVisible).toBe(false)
    })

    it('toggles to visible', () => {
      const { store } = setup()
      store.toggleClientSecretVisibility()
      expect(store.isClientSecretVisible).toBe(true)
    })

    it('toggles back to hidden', () => {
      const { store } = setup()
      store.toggleClientSecretVisibility()
      store.toggleClientSecretVisibility()
      expect(store.isClientSecretVisible).toBe(false)
    })
  })

  // -----------------------------------------------------------------------
  // reset / clear
  // -----------------------------------------------------------------------

  describe('reset', () => {
    it('reverts baseUrl to the initialized value', () => {
      const { store } = setup({ mode: 'edit' })
      store.form.setValue('baseUrl', 'https://api.example.com/v1/999')
      store.reset()
      expect(store.form.getValue('baseUrl')).toBe(VALID_BASE_URL)
    })

    it('clears token unlock state', () => {
      const { store } = setup({ mode: 'edit' })
      store.unlockClientSecretField()
      store.reset()
      expect(store.isClientSecretFieldUnlocked).toBe(false)
    })

    it('clears token visibility state', () => {
      const { store } = setup({ mode: 'edit' })
      store.toggleClientSecretVisibility()
      store.reset()
      expect(store.isClientSecretVisible).toBe(false)
    })

    it('clears an active session connection test success result', async () => {
      const { store } = setup({
        mode: 'edit',
        partialTestResponse: { success: true, message: '' }
      })
      await store.testConnection()
      expect(store.connectionTestSuccess).toBe(true)
      store.reset()
      expect(store.connectionTestSuccess).toBe(false)
      expect(store.hasSessionTestResult).toBe(false)
    })

    it('clears an active session connection test error result', async () => {
      const { store } = setup({
        mode: 'edit',
        partialTestResponse: { success: false, message: 'error' }
      })
      await store.testConnection()
      expect(store.connectionTestError).toBe(true)
      store.reset()
      expect(store.connectionTestError).toBe(false)
      expect(store.hasSessionTestResult).toBe(false)
    })
  })

  describe('clear', () => {
    it('removes initialized state', () => {
      const { store } = setup({ mode: 'edit' })
      store.clear()
      expect(store.isInitialized).toBe(false)
    })

    it('clears form values', () => {
      const { store } = setup({ mode: 'edit' })
      store.form.setValue('baseUrl', 'https://api.example.com/v1/999')
      store.clear()
      expect(store.form.getValue('baseUrl')).toBe('')
    })

    it('clears both session and persisted connection alerts and org id', () => {
      const { store } = setup({ mode: 'edit' })

      store.setPersistedConnectionError('Persisted API error')
      store.setSessionConnectionAlertState(true, false)

      store.clear()

      expect(store.connectionTestSuccess).toBe(false)
      expect(store.connectionTestError).toBe(false)
      expect(store.connectionTestErrorMessage).toBe('')
      expect(store.organizationId).toBeNull()
    })
  })

  // -----------------------------------------------------------------------
  // resetConnectionTest — session vs persisted error handling
  // -----------------------------------------------------------------------

  describe('resetConnectionTest', () => {
    it('resets token unlock state', () => {
      const { store } = setup({ mode: 'edit' })
      store.unlockClientSecretField()
      store.resetConnectionTest()
      expect(store.isClientSecretFieldUnlocked).toBe(false)
    })

    it('preserves persisted error while clearing session error', () => {
      const { store } = setup({ mode: 'edit' })

      store.setPersistedConnectionError('Persisted connection failure')
      store.setSessionConnectionAlertState(
        false,
        true,
        'Session connection failure'
      )

      expect(store.connectionTestError).toBe(true)
      expect(store.connectionTestErrorMessage).toBe(
        'Session connection failure'
      )

      store.resetConnectionTest()

      expect(store.connectionTestError).toBe(true)
      expect(store.connectionTestErrorMessage).toBe(
        'Persisted connection failure'
      )
    })
  })

  // -----------------------------------------------------------------------
  // hasSessionTestResult
  // -----------------------------------------------------------------------

  describe('hasSessionTestResult', () => {
    it('is false before any test has run', () => {
      const { store } = setup({ mode: 'edit' })
      expect(store.hasSessionTestResult).toBe(false)
    })

    it('is true after a successful test', async () => {
      const { store } = setup({
        mode: 'edit',
        partialTestResponse: { success: true, message: '' }
      })
      await store.testConnection()
      expect(store.hasSessionTestResult).toBe(true)
    })

    it('is true after a failed test', async () => {
      const { store } = setup({
        mode: 'edit',
        partialTestResponse: { success: false, message: 'Connection refused' }
      })
      await store.testConnection()
      expect(store.hasSessionTestResult).toBe(true)
    })

    it('is false when only a persisted (non-session) error is set', () => {
      const { store } = setup({ mode: 'edit' })
      store.setPersistedConnectionError('Persisted error')
      expect(store.hasSessionTestResult).toBe(false)
    })
  })

  // -----------------------------------------------------------------------
  // hasFailedSessionTest
  // -----------------------------------------------------------------------

  describe('hasFailedSessionTest', () => {
    it('is false before any test has run', () => {
      const { store } = setup({ mode: 'edit' })
      expect(store.hasFailedSessionTest).toBe(false)
    })

    it('is false when only a persisted (non-session) error is set', () => {
      const { store } = setup({ mode: 'edit' })
      store.setPersistedConnectionError('Persisted error')
      expect(store.hasFailedSessionTest).toBe(false)
    })

    it('is true after a failed test', async () => {
      const { store } = setup({
        mode: 'edit',
        partialTestResponse: { success: false, message: 'Connection refused' }
      })
      await store.testConnection()
      expect(store.hasFailedSessionTest).toBe(true)
    })

    it('is false after a successful test', async () => {
      const { store } = setup({
        mode: 'edit',
        partialTestResponse: { success: true, message: '' }
      })
      await store.testConnection()
      expect(store.hasFailedSessionTest).toBe(false)
    })
  })
})
