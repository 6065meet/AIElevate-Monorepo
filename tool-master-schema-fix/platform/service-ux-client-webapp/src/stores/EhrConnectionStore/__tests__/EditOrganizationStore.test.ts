import { beforeEach, describe, expect, it } from 'vitest'
import type { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'
import { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import { OrganizationEntity } from '@/src/entities/OrganizationEntity'
import { createTestContext } from '@/src/test/createTestContext'
import {
  createEhrConnectionRowData,
  type EhrConnectionRowData
} from '../EhrConnectionRowData'

const ORG_ID = 'org-1'
const SQL_CONNECTION_ID = 'conn-sql-1'
const SMB_CONNECTION_ID = 'conn-smb-1'
const NOT_SPECIFIED_LABEL = 'Not Specified'

const BASE_SQL_CONNECTION: ConnectionDomain.ConnectionGetResponse = {
  id: SQL_CONNECTION_ID,
  name: 'Next Gen Connection',
  type: 'sql',
  frequency: 'daily',
  config: {
    type: 'sql',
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

const BASE_SMB_CONNECTION: ConnectionDomain.ConnectionGetResponse = {
  id: SMB_CONNECTION_ID,
  name: 'File Share Connection',
  type: 'smb',
  frequency: 'daily',
  config: {
    type: 'smb',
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
      connection_ids: [SQL_CONNECTION_ID, SMB_CONNECTION_ID],
      connection: BASE_SQL_CONNECTION,
      connections: [BASE_SQL_CONNECTION, BASE_SMB_CONNECTION],
      ...overrides
    })

  return createEhrConnectionRowData(
    OrganizationEntity.fromApiData(organizationData),
    NOT_SPECIFIED_LABEL
  )
}

describe('EditOrganizationStore section alert state', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll()
  })

  it('shows Organization Details error for org-level error codes', () => {
    const { ehrConnectionStore } = testContext.createStores()

    const row = buildMockOrg({
      status: 'error',
      error_code: 'invalid_vendor',
      connections: [BASE_SQL_CONNECTION, BASE_SMB_CONNECTION],
      connection: BASE_SQL_CONNECTION
    })

    ehrConnectionStore.setClientSideRowData([row])
    ehrConnectionStore.editOrganizationStore.setOrganizationEntity(row)

    const detailsFormStore =
      ehrConnectionStore.editOrganizationStore.detailsFormStore
    const databaseFormStore =
      ehrConnectionStore.editOrganizationStore.databaseFormStore
    const fileShareFormStore =
      ehrConnectionStore.editOrganizationStore.fileShareFormStore

    expect(detailsFormStore.showSectionErrorBanner).toBe(true)
    expect(detailsFormStore.sectionErrorMessage.length).toBeGreaterThan(0)
    expect(databaseFormStore.connectionTestError).toBe(false)
    expect(databaseFormStore.connectionTestSuccess).toBe(false)
    expect(fileShareFormStore.connectionTestError).toBe(false)
    expect(fileShareFormStore.connectionTestSuccess).toBe(false)
  })

  it('shows DB error banner and keeps SMB neutral when SQL has persisted error', () => {
    const { ehrConnectionStore } = testContext.createStores()

    const sqlWithError: ConnectionDomain.ConnectionGetResponse = {
      ...BASE_SQL_CONNECTION,
      error: 'HTTP/1.1 401 Unauthorized\nServer: Epic/2024.1'
    }

    const row = buildMockOrg({
      status: 'error',
      error_code: 'connection_failed',
      connection: sqlWithError,
      connections: [sqlWithError, BASE_SMB_CONNECTION]
    })

    ehrConnectionStore.setClientSideRowData([row])
    ehrConnectionStore.editOrganizationStore.setOrganizationEntity(row)

    const detailsFormStore =
      ehrConnectionStore.editOrganizationStore.detailsFormStore
    const databaseFormStore =
      ehrConnectionStore.editOrganizationStore.databaseFormStore
    const fileShareFormStore =
      ehrConnectionStore.editOrganizationStore.fileShareFormStore

    expect(detailsFormStore.showSectionErrorBanner).toBe(false)
    expect(databaseFormStore.connectionTestError).toBe(true)
    expect(databaseFormStore.connectionTestErrorMessage).toContain('401')
    expect(fileShareFormStore.connectionTestError).toBe(false)
    expect(fileShareFormStore.connectionTestSuccess).toBe(false)
  })

  it('shows file-share error banner and keeps DB neutral when SMB has persisted error', () => {
    const { ehrConnectionStore } = testContext.createStores()

    const smbWithError: ConnectionDomain.ConnectionGetResponse = {
      ...BASE_SMB_CONNECTION,
      error: 'SMB path not reachable'
    }

    const row = buildMockOrg({
      status: 'error',
      error_code: 'connection_failed',
      connection: BASE_SQL_CONNECTION,
      connections: [BASE_SQL_CONNECTION, smbWithError]
    })

    ehrConnectionStore.setClientSideRowData([row])
    ehrConnectionStore.editOrganizationStore.setOrganizationEntity(row)

    const detailsFormStore =
      ehrConnectionStore.editOrganizationStore.detailsFormStore
    const databaseFormStore =
      ehrConnectionStore.editOrganizationStore.databaseFormStore
    const fileShareFormStore =
      ehrConnectionStore.editOrganizationStore.fileShareFormStore

    expect(detailsFormStore.showSectionErrorBanner).toBe(false)
    expect(databaseFormStore.connectionTestError).toBe(false)
    expect(databaseFormStore.connectionTestSuccess).toBe(false)
    expect(fileShareFormStore.connectionTestError).toBe(true)
    expect(fileShareFormStore.connectionTestErrorMessage).toContain(
      'not reachable'
    )
  })

  it('shows file-share remediation when a healthy legacy NextGen org is missing SMB in v2', () => {
    const { ehrConnectionStore } = testContext.createStores()

    const row = buildMockOrg({
      status: 'healthy',
      ehr_vendor_id: 'nextgen',
      ehr_vendor_name: 'NextGen',
      connection_id: SQL_CONNECTION_ID,
      connection_ids: [SQL_CONNECTION_ID],
      connection: BASE_SQL_CONNECTION,
      connections: [BASE_SQL_CONNECTION]
    })

    ehrConnectionStore.setClientSideRowData([row])
    ehrConnectionStore.editOrganizationStore.setOrganizationEntity(row)

    const detailsFormStore =
      ehrConnectionStore.editOrganizationStore.detailsFormStore
    const databaseFormStore =
      ehrConnectionStore.editOrganizationStore.databaseFormStore
    const fileShareFormStore =
      ehrConnectionStore.editOrganizationStore.fileShareFormStore

    expect(detailsFormStore.showSectionErrorBanner).toBe(false)
    expect(databaseFormStore.connectionTestError).toBe(false)
    expect(fileShareFormStore.connectionTestError).toBe(true)
    expect(
      fileShareFormStore.connectionTestErrorMessage.length
    ).toBeGreaterThan(0)
  })

  it('shows both section banners when an errored NextGen org is missing SQL and SMB connections', () => {
    const { ehrConnectionStore } = testContext.createStores()

    const row = buildMockOrg({
      status: 'error',
      error_code: 'orphaned_connection',
      ehr_vendor_id: 'nextgen',
      ehr_vendor_name: 'NextGen',
      connection_id: undefined,
      connection_ids: [],
      connection: undefined,
      connections: []
    })

    ehrConnectionStore.setClientSideRowData([row])
    ehrConnectionStore.editOrganizationStore.setOrganizationEntity(row)

    const databaseFormStore =
      ehrConnectionStore.editOrganizationStore.databaseFormStore
    const fileShareFormStore =
      ehrConnectionStore.editOrganizationStore.fileShareFormStore

    expect(databaseFormStore.connectionTestError).toBe(true)
    expect(databaseFormStore.connectionTestErrorMessage.length).toBeGreaterThan(
      0
    )
    expect(fileShareFormStore.connectionTestError).toBe(true)
    expect(
      fileShareFormStore.connectionTestErrorMessage.length
    ).toBeGreaterThan(0)
  })

  it('routes generic backend errors to SMB when the SMB connection has persisted error details', () => {
    const { ehrConnectionStore } = testContext.createStores()

    const smbWithError: ConnectionDomain.ConnectionGetResponse = {
      ...BASE_SMB_CONNECTION,
      error: 'SMB credential rejected'
    }

    const row = buildMockOrg({
      status: 'error',
      error_code: 'backend_error',
      connection: BASE_SQL_CONNECTION,
      connections: [BASE_SQL_CONNECTION, smbWithError]
    })

    ehrConnectionStore.setClientSideRowData([row])
    ehrConnectionStore.editOrganizationStore.setOrganizationEntity(row)

    const detailsFormStore =
      ehrConnectionStore.editOrganizationStore.detailsFormStore
    const databaseFormStore =
      ehrConnectionStore.editOrganizationStore.databaseFormStore
    const fileShareFormStore =
      ehrConnectionStore.editOrganizationStore.fileShareFormStore

    expect(detailsFormStore.showSectionErrorBanner).toBe(false)
    expect(databaseFormStore.connectionTestError).toBe(false)
    expect(fileShareFormStore.connectionTestError).toBe(true)
    expect(fileShareFormStore.connectionTestErrorMessage).toContain(
      'credential rejected'
    )
  })

  it('keeps generic backend errors on organization details when no connection has persisted error details', () => {
    const { ehrConnectionStore } = testContext.createStores()

    const row = buildMockOrg({
      status: 'error',
      error_code: 'backend_error',
      connection: BASE_SQL_CONNECTION,
      connections: [BASE_SQL_CONNECTION, BASE_SMB_CONNECTION]
    })

    ehrConnectionStore.setClientSideRowData([row])
    ehrConnectionStore.editOrganizationStore.setOrganizationEntity(row)

    const detailsFormStore =
      ehrConnectionStore.editOrganizationStore.detailsFormStore
    const databaseFormStore =
      ehrConnectionStore.editOrganizationStore.databaseFormStore
    const fileShareFormStore =
      ehrConnectionStore.editOrganizationStore.fileShareFormStore

    expect(detailsFormStore.showSectionErrorBanner).toBe(true)
    expect(detailsFormStore.sectionErrorMessage.length).toBeGreaterThan(0)
    expect(databaseFormStore.connectionTestError).toBe(false)
    expect(fileShareFormStore.connectionTestError).toBe(false)
  })

  it('hides stale SMB error banner when organization status is healthy', () => {
    const { ehrConnectionStore } = testContext.createStores()

    const smbWithError: ConnectionDomain.ConnectionGetResponse = {
      ...BASE_SMB_CONNECTION,
      error: 'SMB authentication failed'
    }

    const row = buildMockOrg({
      status: 'healthy',
      connection: BASE_SQL_CONNECTION,
      connections: [BASE_SQL_CONNECTION, smbWithError]
    })

    ehrConnectionStore.setClientSideRowData([row])
    ehrConnectionStore.editOrganizationStore.setOrganizationEntity(row)

    const databaseFormStore =
      ehrConnectionStore.editOrganizationStore.databaseFormStore
    const fileShareFormStore =
      ehrConnectionStore.editOrganizationStore.fileShareFormStore

    expect(databaseFormStore.connectionTestError).toBe(false)
    expect(fileShareFormStore.connectionTestError).toBe(false)
    expect(fileShareFormStore.connectionTestErrorMessage).toBe('')
  })
})

describe('EditOrganizationStore re-initialization guard (hasSessionTestResult)', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll()
  })

  /**
   * Regression: a background refetch (checkOrganizationStatus) triggered
   * setOrganizationEntity while hasChanges was false (locked password), wiping
   * the session test error that had just been set.
   * Bug: error disappears a second or two after a failed connection test.
   */
  it('does not re-initialize fileShareFormStore when an active session test error is present', () => {
    const { ehrConnectionStore } = testContext.createStores()

    const smbWithError: ConnectionDomain.ConnectionGetResponse = {
      ...BASE_SMB_CONNECTION,
      error: 'SMB auth failed'
    }
    const row = buildMockOrg({
      status: 'error',
      error_code: 'connection_failed',
      connection: BASE_SQL_CONNECTION,
      connections: [BASE_SQL_CONNECTION, smbWithError]
    })

    ehrConnectionStore.setClientSideRowData([row])
    const editStore = ehrConnectionStore.editOrganizationStore
    editStore.setOrganizationEntity(row)

    const fileShareFormStore = editStore.fileShareFormStore

    // Simulate a just-completed failed test result (e.g., testConnectionWithPartialUpdate)
    fileShareFormStore.setSessionConnectionAlertState(
      false,
      true,
      'Bad credentials'
    )
    expect(fileShareFormStore.connectionTestError).toBe(true)
    expect(fileShareFormStore.hasSessionTestResult).toBe(true)

    // Simulate a background refetch calling setOrganizationEntity again
    // (e.g., checkOrganizationStatus() fire-and-forget completing)
    editStore.setOrganizationEntity(row)

    // Session test error must NOT be wiped by the background re-init
    expect(fileShareFormStore.connectionTestError).toBe(true)
    expect(fileShareFormStore.connectionTestErrorMessage).toBe(
      'Bad credentials'
    )
  })

  /**
   * Regression: after a successful test+save, a concurrent checkOrganizationStatus
   * refetch re-initialized the form store after handleTestAndSave set success state,
   * then _initializeSectionAlertState restored the persisted backend error before
   * the async middleware re-test had cleared it.
   * Bug: error banner returns after a successful save.
   */
  it('does not re-initialize fileShareFormStore when an active session test success is present', () => {
    const { ehrConnectionStore } = testContext.createStores()

    const smbWithError: ConnectionDomain.ConnectionGetResponse = {
      ...BASE_SMB_CONNECTION,
      error: 'Old auth error'
    }
    const row = buildMockOrg({
      status: 'error',
      error_code: 'connection_failed',
      connection: BASE_SQL_CONNECTION,
      connections: [BASE_SQL_CONNECTION, smbWithError]
    })

    ehrConnectionStore.setClientSideRowData([row])
    const editStore = ehrConnectionStore.editOrganizationStore
    editStore.setOrganizationEntity(row)

    const fileShareFormStore = editStore.fileShareFormStore

    // Simulate handleTestAndSave calling setSessionConnectionAlertState(true, false) after save
    fileShareFormStore.setSessionConnectionAlertState(true, false)
    expect(fileShareFormStore.connectionTestSuccess).toBe(true)
    expect(fileShareFormStore.hasSessionTestResult).toBe(true)

    // Simulate the concurrent checkOrganizationStatus refetch arriving with
    // stale data that still carries the old connection error
    editStore.setOrganizationEntity(row)

    // Success state must survive; the persisted error must not be restored
    expect(fileShareFormStore.connectionTestSuccess).toBe(true)
    expect(fileShareFormStore.connectionTestError).toBe(false)
  })

  it('re-initializes fileShareFormStore normally when there is no active session test result', () => {
    const { ehrConnectionStore } = testContext.createStores()

    const smbWithError: ConnectionDomain.ConnectionGetResponse = {
      ...BASE_SMB_CONNECTION,
      error: 'SMB connection failed'
    }
    const rowWithError = buildMockOrg({
      status: 'error',
      error_code: 'connection_failed',
      connection: BASE_SQL_CONNECTION,
      connections: [BASE_SQL_CONNECTION, smbWithError]
    })
    const rowClean = buildMockOrg({
      status: 'healthy',
      connection: BASE_SQL_CONNECTION,
      connections: [BASE_SQL_CONNECTION, BASE_SMB_CONNECTION]
    })

    ehrConnectionStore.setClientSideRowData([rowWithError])
    const editStore = ehrConnectionStore.editOrganizationStore
    editStore.setOrganizationEntity(rowWithError)

    const fileShareFormStore = editStore.fileShareFormStore
    expect(fileShareFormStore.connectionTestError).toBe(true)

    // Reset session test state explicitly (as handleLeave/handleCancelEdit does)
    fileShareFormStore.resetConnectionTest()
    expect(fileShareFormStore.hasSessionTestResult).toBe(false)

    // Now a background refetch with clean data should re-initialize normally
    ehrConnectionStore.setClientSideRowData([rowClean])
    editStore.setOrganizationEntity(rowClean)

    expect(fileShareFormStore.connectionTestError).toBe(false)
  })

  /**
   * Regression: switching to a different organization while a session test
   * result is still active must always load the new org's fresh data, not
   * leave the form store bound to the previous org.
   */
  it('always re-initializes form stores when switching to a different organization, even with an active session test result', () => {
    const { ehrConnectionStore } = testContext.createStores()

    const ORG_ID_2 = 'org-2'
    const SMB_CONNECTION_ID_2 = 'conn-smb-2'
    const SQL_CONNECTION_ID_2 = 'conn-sql-2'

    const sqlConnection2: ConnectionDomain.ConnectionGetResponse = {
      ...BASE_SQL_CONNECTION,
      id: SQL_CONNECTION_ID_2,
      config: {
        type: 'sql',
        host: 'other-db.example.com',
        port: 1433,
        user: 'app_user',
        database: 'claims_db'
      }
    }
    const smbConnection2: ConnectionDomain.ConnectionGetResponse = {
      ...BASE_SMB_CONNECTION,
      id: SMB_CONNECTION_ID_2,
      config: {
        type: 'smb',
        host: 'other-files.example.com',
        share: 'other',
        port: 445,
        user: 'smb_user'
      }
    }
    const rowOrg2 = (() => {
      const data =
        OrganizationDomain.validators.OrganizationSummaryGetResponseSchema.parse(
          {
            id: ORG_ID_2,
            name: 'Second Org',
            description: '',
            ehr_vendor_id: 'vendor-2',
            administrators: ['admin2@example.com'],
            notes: false,
            status: 'healthy',
            created_at: '2024-01-01T00:00:00Z',
            updated_at: '2024-01-01T00:00:00Z',
            connection_id: SQL_CONNECTION_ID_2,
            connection_ids: [SQL_CONNECTION_ID_2, SMB_CONNECTION_ID_2],
            connection: sqlConnection2,
            connections: [sqlConnection2, smbConnection2]
          }
        )
      return createEhrConnectionRowData(
        OrganizationEntity.fromApiData(data),
        NOT_SPECIFIED_LABEL
      )
    })()

    const row1 = buildMockOrg()
    ehrConnectionStore.setClientSideRowData([row1, rowOrg2])
    const editStore = ehrConnectionStore.editOrganizationStore

    // Load org-1 and simulate a successful test result
    editStore.setOrganizationEntity(row1)
    editStore.fileShareFormStore.setSessionConnectionAlertState(true, false)
    expect(editStore.fileShareFormStore.connectionTestSuccess).toBe(true)
    expect(editStore.fileShareFormStore.hasSessionTestResult).toBe(true)
    expect(editStore.fileShareFormStore.organizationId).toBe(ORG_ID)

    // Navigate to org-2 — must re-initialize despite the active test result
    editStore.setOrganizationEntity(rowOrg2)

    expect(editStore.fileShareFormStore.organizationId).toBe(ORG_ID_2)
    // Success state from org-1 must be cleared after loading org-2
    expect(editStore.fileShareFormStore.connectionTestSuccess).toBe(false)
    // form should reflect org-2's SMB share path
    expect(editStore.fileShareFormStore.form.getValue('smbPath')).toContain(
      'other'
    )
  })

  it('clears transient DB and SMB success state when the edit drawer closes before reopening the same org', () => {
    const { ehrConnectionStore } = testContext.createStores()

    const row = buildMockOrg({
      status: 'error',
      error_code: 'invalid_vendor',
      connection: BASE_SQL_CONNECTION,
      connections: [BASE_SQL_CONNECTION, BASE_SMB_CONNECTION]
    })

    ehrConnectionStore.setClientSideRowData([row])

    const editStore = ehrConnectionStore.editOrganizationStore
    editStore.setOrganizationEntity(row)
    editStore.databaseFormStore.setSessionConnectionAlertState(true, false)
    editStore.fileShareFormStore.setSessionConnectionAlertState(true, false)

    ehrConnectionStore.drawerStore.open()
    ehrConnectionStore.drawerStore.setOpenFromRoute(false)

    expect(editStore.organizationEntity).toBeNull()
    expect(editStore.databaseFormStore.connectionTestSuccess).toBe(false)
    expect(editStore.fileShareFormStore.connectionTestSuccess).toBe(false)

    editStore.setOrganizationEntity(row)

    expect(editStore.detailsFormStore.showSectionErrorBanner).toBe(true)
    expect(editStore.databaseFormStore.connectionTestSuccess).toBe(false)
    expect(editStore.databaseFormStore.connectionTestError).toBe(false)
    expect(editStore.fileShareFormStore.connectionTestSuccess).toBe(false)
    expect(editStore.fileShareFormStore.connectionTestError).toBe(false)
  })
})
