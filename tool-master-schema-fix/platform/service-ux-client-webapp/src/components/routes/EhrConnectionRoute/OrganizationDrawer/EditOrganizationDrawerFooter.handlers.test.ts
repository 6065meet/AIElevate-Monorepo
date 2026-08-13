import type { UseNavigateResult } from '@tanstack/react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'
import { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import { OrganizationEntity } from '@/src/entities/OrganizationEntity'
import type { EditOrganizationStore } from '@/src/stores/EhrConnectionStore/EditOrganizationStore'
import {
  createEhrConnectionRowData,
  type EhrConnectionRowData
} from '@/src/stores/EhrConnectionStore/EhrConnectionRowData'
import { createTestContext } from '@/src/test/createTestContext'
import {
  getSectionsToSave,
  handleSaveOpenSections
} from './EditOrganizationDrawerFooter.handlers'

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

const testContext = createTestContext()

beforeEach(() => {
  testContext.restoreAll()
})

function buildOrganizationRow(
  overrides: Partial<OrganizationDomain.OrganizationSummaryGetResponse> = {}
): EhrConnectionRowData {
  const organizationData =
    OrganizationDomain.validators.OrganizationSummaryGetResponseSchema.parse({
      id: ORG_ID,
      name: 'Test Org',
      description: '',
      ehr_vendor_id: 'nextgen',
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

function setUpEditStore(
  overrides?: Partial<OrganizationDomain.OrganizationSummaryGetResponse>
): EditOrganizationStore {
  const { ehrConnectionStore } = testContext.createStores()
  const row = buildOrganizationRow(overrides)

  ehrConnectionStore.setClientSideRowData([row])

  const editStore = ehrConnectionStore.editOrganizationStore
  editStore.setOrganizationEntity(row)

  return editStore
}

function injectToastSpy(): ReturnType<typeof vi.fn> {
  const toastSpy = vi
    .fn()
    .mockReturnValue({ id: 'test', dismiss: vi.fn(), update: vi.fn() })
  const environment = testContext.createEnvironment()

  // _setToastFunctions is a no-op in the test environment, so assign the
  // (optional, mutable) property directly.
  environment.toastFunctions = {
    toast: toastSpy,
    dismiss: vi.fn(),
    toasts: []
  }

  return toastSpy
}

function createNavigateSpy(): UseNavigateResult<'/ehr-connection/2/organization/$organizationId/edit'> &
  ReturnType<typeof vi.fn> {
  return vi.fn().mockResolvedValue(undefined)
}

describe('getSectionsToSave', () => {
  it('leaves an auto-expanded connection section out while the user edits details', () => {
    // EditOrganizationRoute latches a section with a persisted error into the
    // URL, so "open" does not mean the user is working on it.
    const editStore = setUpEditStore({
      status: 'error',
      error_code: 'connection_failed',
      connection: BASE_SQL_CONNECTION,
      connections: [
        BASE_SQL_CONNECTION,
        { ...BASE_SMB_CONNECTION, error: 'Invalid credentials' }
      ]
    })

    editStore.detailsFormStore.form.setValue('name', 'Renamed Org')

    expect(getSectionsToSave(editStore, ['details', 'fileShare'])).toEqual([
      'details'
    ])
  })

  it('includes a connection section once the user changes one of its fields', () => {
    const editStore = setUpEditStore()

    editStore.fileShareFormStore.form.setValue('username', 'new_smb_user')

    expect(getSectionsToSave(editStore, ['details', 'fileShare'])).toEqual([
      'details',
      'fileShare'
    ])
  })

  it('includes a connection section that already carries a session test result', () => {
    const editStore = setUpEditStore()

    editStore.databaseFormStore.setSessionConnectionAlertState(false, true)

    expect(getSectionsToSave(editStore, ['database', 'fileShare'])).toEqual([
      'database'
    ])
  })

  it('falls back to every open section when nothing has been touched yet', () => {
    const editStore = setUpEditStore()

    expect(getSectionsToSave(editStore, ['database', 'fileShare'])).toEqual([
      'database',
      'fileShare'
    ])
  })
})

describe('handleSaveOpenSections', () => {
  it('does not toast a connection test failure, which the section already shows inline', async () => {
    const toastSpy = injectToastSpy()
    const navigate = createNavigateSpy()
    const environment = testContext.createEnvironment()
    const editStore = setUpEditStore()

    environment.spies.restService
      .spyFor('testConnectionWithPartialUpdate')
      .mockResolvedValue({ success: false, message: 'Invalid credentials' })

    editStore.fileShareFormStore.form.setValue('username', 'new_smb_user')

    await handleSaveOpenSections(editStore, ['fileShare'], navigate)()

    expect(toastSpy).not.toHaveBeenCalled()
    expect(editStore.fileShareFormStore.connectionTestError).toBe(true)
    // The section stays open so the user can correct it.
    expect(navigate).not.toHaveBeenCalled()
  })

  it('toasts the name the user just typed rather than the previously loaded one', async () => {
    const toastSpy = injectToastSpy()
    const navigate = createNavigateSpy()
    const environment = testContext.createEnvironment()
    const editStore = setUpEditStore()

    environment.spies.restService
      .spyFor('updateOrganization')
      .mockResolvedValue({ id: ORG_ID, name: 'renamed org' })

    editStore.detailsFormStore.form.setValue('name', 'Renamed Org')

    await handleSaveOpenSections(editStore, ['details'], navigate)()

    expect(toastSpy).toHaveBeenCalledTimes(1)

    const [toastProps] = toastSpy.mock.calls[0]
    expect(toastProps.variant).toBe('success')
    expect(JSON.stringify(toastProps.description)).toContain('Renamed Org')

    // The entity still holds the pre-save name, which is what the toast used to
    // report after a rename.
    expect(editStore.organizationEntity?.name).toBe('Test Org')
    expect(navigate).toHaveBeenCalledTimes(1)
  })
})
