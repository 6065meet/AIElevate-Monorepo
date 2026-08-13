import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'
import { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import { OrganizationEntity } from '@/src/entities/OrganizationEntity'
import { createTestContext } from '@/src/test/createTestContext'
import {
  createEhrConnectionRowData,
  type EhrConnectionRowData
} from '../EhrConnectionRowData'

const NOT_SPECIFIED_LABEL = 'Not Specified'

const BASE_SQL_CONNECTION: ConnectionDomain.ConnectionGetResponse = {
  id: 'conn-sql-1',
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

function buildMockOrganizationData(
  overrides: Partial<OrganizationDomain.OrganizationSummaryGetResponse> = {}
): OrganizationDomain.OrganizationSummaryGetResponse {
  return OrganizationDomain.validators.OrganizationSummaryGetResponseSchema.parse(
    {
      id: 'org-1',
      name: 'Test Org',
      description: '',
      ehr_vendor_id: 'vendor-1',
      administrators: ['admin@example.com'],
      notes: false,
      status: 'healthy',
      created_at: '2024-01-01T00:00:00Z',
      updated_at: '2024-01-01T00:00:00Z',
      connection_id: BASE_SQL_CONNECTION.id,
      connection_ids: [BASE_SQL_CONNECTION.id],
      connection: BASE_SQL_CONNECTION,
      connections: [BASE_SQL_CONNECTION],
      ...overrides
    }
  )
}

function buildMockOrg(
  overrides: Partial<OrganizationDomain.OrganizationSummaryGetResponse> = {}
): EhrConnectionRowData {
  const organizationData = buildMockOrganizationData(overrides)

  return createEhrConnectionRowData(
    OrganizationEntity.fromApiData(organizationData),
    NOT_SPECIFIED_LABEL
  )
}

function buildMockUpdateResponse(
  overrides: Partial<OrganizationDomain.OrganizationSummaryGetResponse> = {}
): OrganizationDomain.OrganizationUpdateResponse {
  return OrganizationDomain.validators.OrganizationUpdateResponseSchema.parse(
    buildMockOrganizationData(overrides)
  )
}

describe('EhrConnectionStore client-side filter reactivity', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll()
    vi.useRealTimers()
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.runOnlyPendingTimers()
    vi.clearAllTimers()
    vi.useRealTimers()
  })

  it('recomputes rowData immediately when selected filters change from the UI', () => {
    const { ehrConnectionStore } = testContext.createStores()

    const alphaOrg = buildMockOrg({
      id: 'org-alpha',
      name: 'Alpha Health',
      description: 'Primary care',
      status: 'healthy'
    })
    const betaOrg = buildMockOrg({
      id: 'org-beta',
      name: 'Beta Clinic',
      description: 'Specialty',
      status: 'disabled'
    })

    ehrConnectionStore.setClientSideRowData([alphaOrg, betaOrg])

    expect(ehrConnectionStore.rowData).toHaveLength(2)

    ehrConnectionStore.setSelectedFilterValues('name', ['Beta Clinic'])

    expect(ehrConnectionStore.selectedFilters).toEqual({
      name: ['Beta Clinic']
    })
    expect(ehrConnectionStore.rowData).toHaveLength(1)
    expect(ehrConnectionStore.rowData?.[0]?.name).toBe('Beta Clinic')
  })

  it('recomputes rowData immediately when URL-applied filters change after data load', () => {
    const { ehrConnectionStore } = testContext.createStores()

    const alphaOrg = buildMockOrg({
      id: 'org-alpha',
      name: 'Alpha Health',
      description: 'Primary care',
      status: 'healthy'
    })
    const betaOrg = buildMockOrg({
      id: 'org-beta',
      name: 'Beta Clinic',
      description: 'Specialty',
      status: 'disabled'
    })

    ehrConnectionStore.setClientSideRowData([alphaOrg, betaOrg])

    ehrConnectionStore.applyUrlState(
      {
        names: ['Alpha Health']
      },
      vi.fn()
    )

    expect(ehrConnectionStore.selectedFilters).toEqual({
      name: ['Alpha Health']
    })
    expect(ehrConnectionStore.rowData).toHaveLength(1)
    expect(ehrConnectionStore.rowData?.[0]?.name).toBe('Alpha Health')
  })

  it('keeps client-side source data in sync when organizations are added locally', () => {
    const { ehrConnectionStore } = testContext.createStores()

    const alphaOrg = buildMockOrg({
      id: 'org-alpha',
      name: 'Alpha Health',
      description: 'Primary care',
      status: 'healthy'
    })

    ehrConnectionStore.setClientSideRowData([alphaOrg])

    ehrConnectionStore.updateRowDataWithOrganization(
      buildMockUpdateResponse({
        id: 'org-beta',
        name: 'Beta Clinic',
        description: 'Specialty',
        status: 'disabled'
      })
    )

    expect(ehrConnectionStore.organizationRows.map(row => row.name)).toEqual([
      'Beta Clinic',
      'Alpha Health'
    ])

    ehrConnectionStore.setSelectedFilterValues('name', ['Beta Clinic'])

    expect(ehrConnectionStore.rowData).toHaveLength(1)
    expect(ehrConnectionStore.rowData?.[0]?.name).toBe('Beta Clinic')
  })

  it('populates connection-derived row fields immediately when connections are passed to updateRowDataWithOrganization', () => {
    const { ehrConnectionStore } = testContext.createStores()

    ehrConnectionStore.setClientSideRowData([])

    const apiConnection: ConnectionDomain.ConnectionResponse = {
      id: 'conn-api-1',
      name: 'Athena API Connection',
      type: 'api',
      frequency: 'hourly',
      config: {
        type: 'api',
        url: 'https://athena.example.com',
        auth: { type: 'none' }
      },
      error: null,
      last_processed_at: null,
      created_at: '2024-01-01T00:00:00Z',
      updated_at: null
    }

    ehrConnectionStore.updateRowDataWithOrganization(
      buildMockUpdateResponse({
        id: 'org-athena',
        name: 'Athena Org',
        ehr_vendor_id: 'athena-vendor',
        connection_ids: [apiConnection.id]
      }),
      [apiConnection]
    )

    const row = ehrConnectionStore.organizationRows.find(
      r => r.id === 'org-athena'
    )
    expect(row?.organizationEntity.frequency).toBe('hourly')
    expect(row?.apiConnectionId).toBe('conn-api-1')
  })

  it('leaves connection-derived row fields unset when updateRowDataWithOrganization is called without connections (mutation responses omit them)', () => {
    const { ehrConnectionStore } = testContext.createStores()

    ehrConnectionStore.setClientSideRowData([])

    ehrConnectionStore.updateRowDataWithOrganization(
      buildMockUpdateResponse({
        id: 'org-athena',
        name: 'Athena Org',
        ehr_vendor_id: 'athena-vendor'
      })
    )

    const row = ehrConnectionStore.organizationRows.find(
      r => r.id === 'org-athena'
    )
    expect(row?.organizationEntity.frequency).toBeUndefined()
    expect(row?.apiConnectionId).toBeUndefined()
  })

  it('keeps client-side source data in sync when organizations are removed locally', () => {
    const { ehrConnectionStore } = testContext.createStores()

    const alphaOrg = buildMockOrg({
      id: 'org-alpha',
      name: 'Alpha Health',
      description: 'Primary care',
      status: 'healthy'
    })
    const betaOrg = buildMockOrg({
      id: 'org-beta',
      name: 'Beta Clinic',
      description: 'Specialty',
      status: 'disabled'
    })

    ehrConnectionStore.setClientSideRowData([alphaOrg, betaOrg])

    ehrConnectionStore.removeOrganizationFromRowData('org-alpha')

    expect(ehrConnectionStore.organizationRows.map(row => row.name)).toEqual([
      'Beta Clinic'
    ])

    ehrConnectionStore.setSelectedFilterValues('name', ['Alpha Health'])

    expect(ehrConnectionStore.rowData).toHaveLength(0)
  })
})

describe('EhrConnectionStore global search', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll()
  })

  function setupWithRows() {
    const { ehrConnectionStore } = testContext.createStores()

    const alphaOrg = buildMockOrg({
      id: 'org-alpha',
      name: 'Alpha Health',
      description: 'Specialty care',
      status: 'healthy'
    })
    const betaOrg = buildMockOrg({
      id: 'org-beta',
      name: 'Beta Clinic',
      description: 'Primary care',
      status: 'disabled'
    })

    ehrConnectionStore.setClientSideRowData([alphaOrg, betaOrg])

    return ehrConnectionStore
  }

  it('matches rows by organization name', () => {
    const ehrConnectionStore = setupWithRows()

    ehrConnectionStore.setSearchInput('beta')

    expect(ehrConnectionStore.rowData?.map(row => row.name)).toEqual([
      'Beta Clinic'
    ])
  })

  it('does not match rows by non-name fields (dedicated filters own those)', () => {
    const ehrConnectionStore = setupWithRows()

    // description, status, and admin email all belong to other rows' fields
    for (const term of ['Specialty', 'disabled', 'admin@example.com']) {
      ehrConnectionStore.setSearchInput(term)
      expect(ehrConnectionStore.rowData).toHaveLength(0)
    }
  })

  it('uses the organization-specific search placeholder', () => {
    const ehrConnectionStore = setupWithRows()

    expect(ehrConnectionStore.searchPlaceholder).toBe(
      'Search by Organization Name'
    )
  })
})

describe('EhrConnectionStore vendor display names', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll()
  })

  it('maps the System column to the translated vendor display name', () => {
    const { ehrConnectionStore } = testContext.createStores()

    const rows = ehrConnectionStore.mapOrganizationDataToRows([
      buildMockOrganizationData({
        id: 'org-athena',
        ehr_vendor_id: 'athena',
        ehr_vendor_name: 'raw-backend-name'
      }),
      buildMockOrganizationData({
        id: 'org-paragon',
        ehr_vendor_id: 'paragon',
        ehr_vendor_name: 'raw-backend-name'
      })
    ])

    expect(rows.map(row => row.system)).toEqual([
      'athenahealth',
      'Paragon Denali'
    ])
  })

  it('falls back to the raw backend vendor name for unknown vendors', () => {
    const { ehrConnectionStore } = testContext.createStores()

    const rows = ehrConnectionStore.mapOrganizationDataToRows([
      buildMockOrganizationData({
        id: 'org-epic',
        ehr_vendor_id: 'epic',
        ehr_vendor_name: 'Epic Systems'
      })
    ])

    expect(rows.map(row => row.system)).toEqual(['Epic Systems'])
  })
})
