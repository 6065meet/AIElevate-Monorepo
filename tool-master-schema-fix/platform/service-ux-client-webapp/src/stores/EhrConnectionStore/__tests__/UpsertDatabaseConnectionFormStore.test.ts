import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'
import { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import { OrganizationEntity } from '@/src/entities/OrganizationEntity'
import { SqlConnectionFormEntity } from '@/src/entities/SqlConnectionFormEntity'
import { createTestContext } from '@/src/test/createTestContext'
import {
  createEhrConnectionRowData,
  type EhrConnectionRowData
} from '../EhrConnectionRowData'
import { UpsertDatabaseConnectionFormStore } from '../UpsertDatabaseConnectionFormStore'

// --------------------------------------------------------------------------
// Test constants
// --------------------------------------------------------------------------

const ORG_ID = 'org-1'
const SQL_CONNECTION_ID = 'conn-sql-1'
const VALID_HOST = 'db.example.com'
const VALID_PORT = '1433'
const VALID_DATABASE = 'claims_db'
const VALID_USERNAME = 'app_user'
const VALID_PASSWORD = 'correct-horse-battery-staple'
const SMB_CONNECTION_ID = 'conn-smb-1'
const NOT_SPECIFIED_LABEL = 'Not Specified'

const VALID_ENTITY = new SqlConnectionFormEntity({
  host: VALID_HOST,
  port: 1433,
  database: VALID_DATABASE,
  user: VALID_USERNAME
})

const EXISTING_SQL_CONNECTION: ConnectionDomain.ConnectionGetResponse = {
  id: SQL_CONNECTION_ID,
  name: 'Next Gen Connection',
  type: 'sql' as const,
  frequency: 'daily' as const,
  config: {
    type: 'sql' as const,
    host: VALID_HOST,
    port: 1433,
    user: VALID_USERNAME,
    database: VALID_DATABASE
  },
  error: null,
  last_processed_at: null,
  created_at: '2024-01-01T00:00:00Z',
  updated_at: null
}

const EXISTING_SMB_CONNECTION: ConnectionDomain.ConnectionGetResponse = {
  id: SMB_CONNECTION_ID,
  name: 'File Share Connection',
  type: 'smb' as const,
  frequency: 'daily' as const,
  config: {
    type: 'smb' as const,
    host: 'files.example.com',
    share: 'claims',
    port: 445,
    user: 'smb_user'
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
      ehr_vendor_id: 'vendor-1',
      administrators: ['admin@example.com'],
      notes: false,
      status: 'healthy',
      created_at: '2024-01-01T00:00:00Z',
      updated_at: '2024-01-01T00:00:00Z',
      connection_id: SQL_CONNECTION_ID,
      connection_ids: [SQL_CONNECTION_ID],
      connection: EXISTING_SQL_CONNECTION,
      connections: [EXISTING_SQL_CONNECTION],
      ...overrides
    })

  return createEhrConnectionRowData(
    OrganizationEntity.fromApiData(organizationData),
    NOT_SPECIFIED_LABEL
  )
}

function buildMockOrgMissingSqlConnection(): EhrConnectionRowData {
  return buildMockOrg({
    connection_id: SMB_CONNECTION_ID,
    connection_ids: [SMB_CONNECTION_ID],
    connection: EXISTING_SMB_CONNECTION,
    connections: [EXISTING_SMB_CONNECTION]
  })
}

// --------------------------------------------------------------------------
// Tests
// --------------------------------------------------------------------------

describe('UpsertDatabaseConnectionFormStore', () => {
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
    entity?: SqlConnectionFormEntity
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
    const store = new UpsertDatabaseConnectionFormStore(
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

    it('password is required', () => {
      const { store } = setup({ mode: 'create' })
      expect(store.isPasswordRequired).toBe(true)
    })

    it('password lock toggle is not shown', () => {
      const { store } = setup({ mode: 'create' })
      expect(store.showPasswordLockToggle).toBe(false)
    })

    it('fields are not locked', () => {
      const { store } = setup({ mode: 'create' })
      expect(store.areFieldsLocked).toBe(false)
    })

    it('form is not loading', () => {
      const { store } = setup({ mode: 'create' })
      expect(store.isFormLoading).toBe(false)
    })

    it('password field starts as empty string (schema default)', () => {
      const { store } = setup({ mode: 'create' })
      expect(store.form.getValue('password')).toBe('')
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

    it('populates host from entity', () => {
      const { store } = setup({ mode: 'edit' })
      expect(store.form.getValue('host')).toBe(VALID_HOST)
    })

    it('populates port from entity as string', () => {
      const { store } = setup({ mode: 'edit' })
      expect(store.form.getValue('port')).toBe(VALID_PORT)
    })

    it('populates database from entity', () => {
      const { store } = setup({ mode: 'edit' })
      expect(store.form.getValue('database')).toBe(VALID_DATABASE)
    })

    it('populates username from entity', () => {
      const { store } = setup({ mode: 'edit' })
      expect(store.form.getValue('username')).toBe(VALID_USERNAME)
    })

    it('password starts as empty string after initialization, regardless of schema default', () => {
      const { store } = setup({ mode: 'edit' })
      expect(store.form.getValue('password')).toBe('')
    })

    it('password lock toggle is visible', () => {
      const { store } = setup({ mode: 'edit' })
      expect(store.showPasswordLockToggle).toBe(true)
    })

    it('password field starts locked', () => {
      const { store } = setup({ mode: 'edit' })
      expect(store.isPasswordFieldUnlocked).toBe(false)
    })

    it('password is not required while field is locked', () => {
      const { store } = setup({ mode: 'edit' })
      expect(store.isPasswordRequired).toBe(false)
    })

    it('requires password in edit mode when SQL connection is missing', () => {
      const { store } = setup({
        mode: 'edit',
        mockOrgs: [buildMockOrgMissingSqlConnection()]
      })

      expect(store.isConnectionMissing).toBe(true)
      expect(store.showPasswordLockToggle).toBe(false)
      expect(store.isPasswordRequired).toBe(true)
    })
  })

  // -----------------------------------------------------------------------
  // Password field lock / unlock lifecycle
  // -----------------------------------------------------------------------

  describe('password field lock/unlock', () => {
    it('unlockPasswordField marks field as unlocked', () => {
      const { store } = setup({ mode: 'edit' })
      store.unlockPasswordField()
      expect(store.isPasswordFieldUnlocked).toBe(true)
    })

    it('unlockPasswordField clears password to empty string', () => {
      const { store } = setup({ mode: 'edit' })
      store.unlockPasswordField()
      expect(store.form.getValue('password')).toBe('')
    })

    it('password becomes required after unlocking', () => {
      const { store } = setup({ mode: 'edit' })
      store.unlockPasswordField()
      expect(store.isPasswordRequired).toBe(true)
    })

    it('lockPasswordField reverts to locked state', () => {
      const { store } = setup({ mode: 'edit' })
      store.unlockPasswordField()
      store.form.setValue('password', VALID_PASSWORD)
      store.lockPasswordField()
      expect(store.isPasswordFieldUnlocked).toBe(false)
    })

    it('lockPasswordField clears the entered password', () => {
      const { store } = setup({ mode: 'edit' })
      store.unlockPasswordField()
      store.form.setValue('password', VALID_PASSWORD)
      store.lockPasswordField()
      expect(store.form.getValue('password')).toBe('')
    })

    it('password is no longer required after re-locking', () => {
      const { store } = setup({ mode: 'edit' })
      store.unlockPasswordField()
      store.lockPasswordField()
      expect(store.isPasswordRequired).toBe(false)
    })

    it('password visibility resets to hidden when field is locked', () => {
      const { store } = setup({ mode: 'edit' })
      store.unlockPasswordField()
      store.togglePasswordVisibility()
      expect(store.isPasswordVisible).toBe(true)
      store.lockPasswordField()
      expect(store.isPasswordVisible).toBe(false)
    })
  })

  // -----------------------------------------------------------------------
  // validateAll — conditional password requirement
  // -----------------------------------------------------------------------

  describe('validateAll', () => {
    it('fails in create mode when password is empty (schema default of empty string is not sufficient)', () => {
      const { store } = setup({ mode: 'create' })
      store.form.setValue('host', VALID_HOST)
      store.form.setValue('port', VALID_PORT)
      store.form.setValue('database', VALID_DATABASE)
      store.form.setValue('username', VALID_USERNAME)
      // password is '' (schema default) — required in create mode
      expect(store.validateAll()).toBe(false)
    })

    it('passes in create mode when all fields including password are filled', () => {
      const { store } = setup({ mode: 'create' })
      store.form.setValue('host', VALID_HOST)
      store.form.setValue('port', VALID_PORT)
      store.form.setValue('database', VALID_DATABASE)
      store.form.setValue('username', VALID_USERNAME)
      store.form.setValue('password', VALID_PASSWORD)
      expect(store.validateAll()).toBe(true)
    })

    it('passes in edit mode with locked password — empty string default is ignored', () => {
      const { store } = setup({ mode: 'edit' })
      // password = '' from schema default, but not required when locked
      expect(store.validateAll()).toBe(true)
    })

    it('fails in edit mode when password is unlocked but still empty', () => {
      const { store } = setup({ mode: 'edit' })
      store.unlockPasswordField()
      // password remains '' after unlock
      expect(store.validateAll()).toBe(false)
    })

    it('passes in edit mode when password is unlocked and has a value', () => {
      const { store } = setup({ mode: 'edit' })
      store.unlockPasswordField()
      store.form.setValue('password', VALID_PASSWORD)
      expect(store.validateAll()).toBe(true)
    })

    it('setting error on password field makes it invalid', () => {
      const { store } = setup({ mode: 'edit' })
      store.unlockPasswordField()
      store.validateAll() // triggers required error
      expect(store.form.isInvalid('password')).toBe(true)
    })
  })

  // -----------------------------------------------------------------------
  // getApiConfig — password omission
  // -----------------------------------------------------------------------

  describe('getApiConfig', () => {
    it('omits the password key entirely when encodedPassword is undefined', () => {
      const { store } = setup({ mode: 'edit' })
      const config = store.getApiConfig(undefined)
      expect('password' in config).toBe(false)
    })

    it('includes the password key when encodedPassword is provided', () => {
      const { store } = setup({ mode: 'edit' })
      const encoded = btoa(VALID_PASSWORD)
      const config = store.getApiConfig(encoded)
      expect(config.password).toBe(encoded)
    })

    it('builds correct host, port, database, user from entity', () => {
      const { store } = setup({ mode: 'edit' })
      const config = store.getApiConfig(undefined)
      expect(config.host).toBe(VALID_HOST)
      expect(config.port).toBe(1433)
      expect(config.database).toBe(VALID_DATABASE)
      expect(config.user).toBe(VALID_USERNAME)
      expect(config.type).toBe('sql')
    })
  })

  // -----------------------------------------------------------------------
  // testConnection — API path and password handling
  // -----------------------------------------------------------------------

  describe('testConnection', () => {
    it('uses testConnectionWithPartialUpdate and omits password when locked in edit mode', async () => {
      const { store, spies } = setup({
        mode: 'edit',
        partialTestResponse: { success: true, message: '' }
      })
      const partialSpy = spies.spyFor('testConnectionWithPartialUpdate')

      expect(store.isPasswordFieldUnlocked).toBe(false)
      const result = await store.testConnection()

      expect(result).toBe(true)
      expect(partialSpy).toHaveBeenCalledTimes(1)
      const callArg = partialSpy.mock.calls[0][0]
      expect(callArg.connectionId).toBe(SQL_CONNECTION_ID)
      // Password must NOT appear in the partial update config
      expect(callArg.partialUpdate.config).not.toHaveProperty('password')
    })

    it('uses testConnectionWithPartialUpdate and includes password when edit mode + password unlocked', async () => {
      const { store, spies } = setup({
        mode: 'edit',
        partialTestResponse: { success: true, message: '' }
      })
      const postSpy = spies.spyFor('postTestConnection')
      const partialSpy = spies.spyFor('testConnectionWithPartialUpdate')

      store.unlockPasswordField()
      store.form.setValue('password', VALID_PASSWORD)
      await store.testConnection()

      expect(partialSpy).toHaveBeenCalledTimes(1)
      expect(postSpy).not.toHaveBeenCalled()
      const callArg = partialSpy.mock.calls[0][0]
      expect(callArg.connectionId).toBe(SQL_CONNECTION_ID)
      expect(callArg.partialUpdate.config.password).toBe(btoa(VALID_PASSWORD))
    })

    it('uses postTestConnection when SQL connection is missing in edit mode', async () => {
      const { store, spies } = setup({
        mode: 'edit',
        mockOrgs: [buildMockOrgMissingSqlConnection()],
        postTestResponse: { success: true, message: '' }
      })
      const postSpy = spies.spyFor('postTestConnection')
      const partialSpy = spies.spyFor('testConnectionWithPartialUpdate')

      store.form.setValue('password', VALID_PASSWORD)
      await store.testConnection()

      expect(postSpy).toHaveBeenCalledTimes(1)
      expect(partialSpy).not.toHaveBeenCalled()
      expect(store.connectionTestSuccess).toBe(true)
    })

    it('uses postTestConnection and includes password in create mode', async () => {
      const { store, spies } = setup({
        mode: 'create',
        postTestResponse: { success: true, message: '' }
      })
      const postSpy = spies.spyFor('postTestConnection')

      store.form.setValue('host', VALID_HOST)
      store.form.setValue('port', VALID_PORT)
      store.form.setValue('database', VALID_DATABASE)
      store.form.setValue('username', VALID_USERNAME)
      store.form.setValue('password', VALID_PASSWORD)
      await store.testConnection()

      expect(postSpy).toHaveBeenCalledTimes(1)
      const callArg = postSpy.mock.calls[0][0]
      expect(callArg.config.password).toBe(btoa(VALID_PASSWORD))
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

    it('clears stale persisted DB error after a successful edit test', async () => {
      const { store } = setup({
        mode: 'edit',
        partialTestResponse: { success: true, message: '' }
      })

      store.setPersistedConnectionError('Old DB auth error')
      expect(store.connectionTestError).toBe(true)

      await store.testConnection()

      expect(store.connectionTestSuccess).toBe(true)
      expect(store.connectionTestError).toBe(false)

      store.resetConnectionTest()

      expect(store.connectionTestSuccess).toBe(false)
      expect(store.connectionTestError).toBe(false)
      expect(store.connectionTestErrorMessage).toBe('')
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
          error:
            '{"type":"Unauthenticated","error":"Invalid username or password"}'
        }
      })

      await store.testConnection()

      expect(store.connectionTestSuccess).toBe(false)
      expect(store.connectionTestError).toBe(true)
      expect(store.connectionTestErrorMessage).toContain('Unauthenticated')
      expect(store.connectionTestErrorMessage).toContain(
        'Invalid username or password'
      )
    })

    it('extracts detailed response payload when request throws a 401 error', async () => {
      const { store, spies } = setup({ mode: 'edit' })

      spies.spyFor('testConnectionWithPartialUpdate').mockRejectedValue(
        Object.assign(new Error('Request failed with status code 401'), {
          isFetchClientError: true,
          response: {
            status: 401,
            statusText: 'Unauthorized',
            data: {
              type: 'Unauthenticated',
              error: 'Invalid username or password'
            }
          }
        })
      )

      await store.testConnection()

      expect(store.connectionTestSuccess).toBe(false)
      expect(store.connectionTestError).toBe(true)
      expect(store.connectionTestErrorMessage).toContain('Unauthenticated')
      expect(store.connectionTestErrorMessage).toContain(
        'Invalid username or password'
      )
    })

    it('returns false without calling API when validation fails', async () => {
      const { store, spies } = setup({ mode: 'create' })
      // Missing required fields — validation will fail
      const partialSpy = spies.spyFor('testConnectionWithPartialUpdate')
      const postSpy = spies.spyFor('postTestConnection')

      const result = await store.testConnection()

      expect(result).toBe(false)
      expect(partialSpy).not.toHaveBeenCalled()
      expect(postSpy).not.toHaveBeenCalled()
    })

    it('locks fields after successful test in create mode', async () => {
      const { store } = setup({
        mode: 'create',
        postTestResponse: { success: true, message: '' }
      })
      store.form.setValue('host', VALID_HOST)
      store.form.setValue('port', VALID_PORT)
      store.form.setValue('database', VALID_DATABASE)
      store.form.setValue('username', VALID_USERNAME)
      store.form.setValue('password', VALID_PASSWORD)
      await store.testConnection()
      expect(store.areFieldsLocked).toBe(true)
    })

    it('does NOT lock fields after successful test in edit mode', async () => {
      const { store } = setup({
        mode: 'edit',
        partialTestResponse: { success: true, message: '' }
      })
      await store.testConnection()
      expect(store.areFieldsLocked).toBe(false)
    })
  })

  // -----------------------------------------------------------------------
  // save — password omission is the critical regression guard
  // -----------------------------------------------------------------------

  describe('save', () => {
    it('omits password from API payload when field is locked (empty string default does not leak)', async () => {
      const { store, spies } = setup({
        mode: 'edit',
        saveResponse: { id: SQL_CONNECTION_ID }
      })
      const saveSpy = spies.spyFor('updateConnectionPartial')

      // Precondition: field is locked, value is the schema default ''
      expect(store.isPasswordFieldUnlocked).toBe(false)
      expect(store.form.getValue('password')).toBe('')

      await store.save()

      expect(saveSpy).toHaveBeenCalledTimes(1)
      const [, updateRequest] = saveSpy.mock.calls[0]
      expect(updateRequest.config).not.toHaveProperty('password')
    })

    it('includes base64-encoded password when field is unlocked with a value', async () => {
      const { store, spies } = setup({
        mode: 'edit',
        saveResponse: { id: SQL_CONNECTION_ID }
      })
      const saveSpy = spies.spyFor('updateConnectionPartial')

      store.unlockPasswordField()
      store.form.setValue('password', VALID_PASSWORD)
      await store.save()

      expect(saveSpy).toHaveBeenCalledTimes(1)
      const [, updateRequest] = saveSpy.mock.calls[0]
      expect(updateRequest.config.password).toBe(btoa(VALID_PASSWORD))
    })

    it('calls updateConnectionPartial with the correct connectionId', async () => {
      const { store, spies } = setup({
        mode: 'edit',
        saveResponse: { id: SQL_CONNECTION_ID }
      })
      const saveSpy = spies.spyFor('updateConnectionPartial')

      await store.save()

      const [connectionId] = saveSpy.mock.calls[0]
      expect(connectionId).toBe(SQL_CONNECTION_ID)
    })

    it('clears password field and resets unlock state after successful save', async () => {
      const { store } = setup({
        mode: 'edit',
        saveResponse: { id: SQL_CONNECTION_ID }
      })

      store.unlockPasswordField()
      store.form.setValue('password', VALID_PASSWORD)
      await store.save()

      expect(store.form.getValue('password')).toBe('')
      expect(store.isPasswordFieldUnlocked).toBe(false)
    })

    it('refetches organizations after successful save', async () => {
      const { store, organizationsStore } = setup({
        mode: 'edit',
        saveResponse: { id: SQL_CONNECTION_ID }
      })
      const refetchSpy = vi
        .spyOn(organizationsStore, 'refetchOrganizations')
        .mockResolvedValue(undefined)

      await store.save()

      expect(refetchSpy).toHaveBeenCalledTimes(1)
    })

    it('throws FormValidationError when password is unlocked but empty', async () => {
      const { store } = setup({ mode: 'edit' })
      store.unlockPasswordField()
      // password is '' — validateAll() will fail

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

    it('uses updateOrganization to create+attach SQL connection when SQL connection is missing', async () => {
      const { store, spies } = setup({
        mode: 'edit',
        mockOrgs: [buildMockOrgMissingSqlConnection()],
        updateOrganizationResponse: { id: ORG_ID }
      })
      const updateOrganizationSpy = spies.spyFor('updateOrganization')
      const updateConnectionSpy = spies.spyFor('updateConnectionPartial')

      store.form.setValue('password', VALID_PASSWORD)
      await store.save()

      expect(updateOrganizationSpy).toHaveBeenCalledTimes(1)
      expect(updateConnectionSpy).not.toHaveBeenCalled()

      const [organizationId, request] = updateOrganizationSpy.mock.calls[0]
      expect(organizationId).toBe(ORG_ID)
      expect(request.connections).toHaveLength(2)
      expect(request.connections[0].type).toBe('smb')
      expect(request.connections[1].type).toBe('sql')
      expect(request.connections[1].config.password).toBe(btoa(VALID_PASSWORD))
    })
  })

  // -----------------------------------------------------------------------
  // hasChanges / changedFields
  // -----------------------------------------------------------------------

  describe('hasChanges', () => {
    it('is false immediately after initialization', () => {
      const { store } = setup({ mode: 'edit' })
      expect(store.hasChanges).toBe(false)
    })

    it('is true when host is changed', () => {
      const { store } = setup({ mode: 'edit' })
      store.form.setValue('host', 'other.db.example.com')
      expect(store.hasChanges).toBe(true)
    })

    it('is false when password field is locked, even though value is empty string', () => {
      const { store } = setup({ mode: 'edit' })
      // password = '' and locked — must not be treated as a change
      expect(store.hasChanges).toBe(false)
    })

    it('is false when password is unlocked but nothing has been typed', () => {
      const { store } = setup({ mode: 'edit' })
      store.unlockPasswordField()
      // password is '' with no input
      expect(store.hasChanges).toBe(false)
    })

    it('is true when password is unlocked and has a value', () => {
      const { store } = setup({ mode: 'edit' })
      store.unlockPasswordField()
      store.form.setValue('password', VALID_PASSWORD)
      expect(store.hasChanges).toBe(true)
    })

    it('changedFields includes password only when unlocked with a value', () => {
      const { store } = setup({ mode: 'edit' })
      store.unlockPasswordField()
      store.form.setValue('password', VALID_PASSWORD)
      expect(store.changedFields.password).toBe(VALID_PASSWORD)
    })

    it('changedFields does not include password when locked', () => {
      const { store } = setup({ mode: 'edit' })
      expect(store.changedFields).not.toHaveProperty('password')
    })
  })

  // -----------------------------------------------------------------------
  // Password visibility toggle
  // -----------------------------------------------------------------------

  describe('togglePasswordVisibility', () => {
    it('starts hidden', () => {
      const { store } = setup()
      expect(store.isPasswordVisible).toBe(false)
    })

    it('toggles to visible', () => {
      const { store } = setup()
      store.togglePasswordVisibility()
      expect(store.isPasswordVisible).toBe(true)
    })

    it('toggles back to hidden', () => {
      const { store } = setup()
      store.togglePasswordVisibility()
      store.togglePasswordVisibility()
      expect(store.isPasswordVisible).toBe(false)
    })
  })

  // -----------------------------------------------------------------------
  // reset / clear
  // -----------------------------------------------------------------------

  describe('reset', () => {
    it('reverts host to the initialized value', () => {
      const { store } = setup({ mode: 'edit' })
      store.form.setValue('host', 'other.db.example.com')
      store.reset()
      expect(store.form.getValue('host')).toBe(VALID_HOST)
    })

    it('clears password unlock state', () => {
      const { store } = setup({ mode: 'edit' })
      store.unlockPasswordField()
      store.reset()
      expect(store.isPasswordFieldUnlocked).toBe(false)
    })

    it('clears password visibility state', () => {
      const { store } = setup({ mode: 'edit' })
      store.togglePasswordVisibility()
      store.reset()
      expect(store.isPasswordVisible).toBe(false)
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
      store.form.setValue('host', 'changed.db.example.com')
      store.clear()
      expect(store.form.getValue('host')).toBe('')
    })

    it('clears both session and persisted connection alerts', () => {
      const { store } = setup({ mode: 'edit' })

      store.setPersistedConnectionError('Persisted DB error')
      store.setSessionConnectionAlertState(true, false)

      store.clear()

      expect(store.connectionTestSuccess).toBe(false)
      expect(store.connectionTestError).toBe(false)
      expect(store.connectionTestErrorMessage).toBe('')
      expect(store.organizationId).toBeNull()
    })
  })

  // -----------------------------------------------------------------------
  // resetConnectionTest
  // -----------------------------------------------------------------------

  describe('resetConnectionTest', () => {
    it('clears connection test success state', async () => {
      const { store } = setup({
        mode: 'edit',
        partialTestResponse: { success: true, message: '' }
      })
      await store.testConnection()
      expect(store.connectionTestSuccess).toBe(true)

      store.resetConnectionTest()
      expect(store.connectionTestSuccess).toBe(false)
    })

    it('clears connection test error state', async () => {
      const { store } = setup({
        mode: 'edit',
        partialTestResponse: { success: false, message: 'error' }
      })
      await store.testConnection()
      expect(store.connectionTestError).toBe(true)

      store.resetConnectionTest()
      expect(store.connectionTestError).toBe(false)
    })

    it('resets password unlock state', () => {
      const { store } = setup({ mode: 'edit' })
      store.unlockPasswordField()
      store.resetConnectionTest()
      expect(store.isPasswordFieldUnlocked).toBe(false)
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

    it('is false after resetConnectionTest clears the session result', async () => {
      const { store } = setup({
        mode: 'edit',
        partialTestResponse: { success: false, message: 'error' }
      })
      await store.testConnection()
      expect(store.hasSessionTestResult).toBe(true)

      store.resetConnectionTest()
      expect(store.hasSessionTestResult).toBe(false)
    })

    it('is false when only a persisted (non-session) error is set', () => {
      const { store } = setup({ mode: 'edit' })
      store.setPersistedConnectionError('Persisted error')
      // persisted errors do not count as a session test result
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
