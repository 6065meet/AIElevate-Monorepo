import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ServiceDomain } from '@/library-common-resources/validators/domains/Service'
import { ClaimFlowV2ServiceEntity } from '@/src/entities/ClaimFlowV2ServiceEntity'
import { createTestContext } from '@/src/test/createTestContext'
import { ClaimFlowServicesV2Store } from './ClaimFlowServicesV2Store'

function createService(
  overrides?: Partial<ServiceDomain.ServiceListItem>
): ServiceDomain.ServiceListItem {
  return {
    id: 'SVC-001',
    claimId: 'CLM-001',
    encounterId: 'ENC-001',
    description: 'Office Visit',
    procedureCode: '99213',
    procedureType: 'CPT',
    denialCodeItems: [],
    daysUntilDue: 10,
    billedAmount: 250,
    paidAmount: 200,
    deniedAmount: 50,
    potentialAmount: 100,
    appealStatus: 'created',
    serviceStart: '2026-01-01',
    serviceEnd: '2026-01-02',
    patientId: 'PAT-001',
    patientName: 'Jane Doe',
    payer: {
      id: 'payer-1',
      name: 'Aetna'
    },
    ...overrides
  }
}

function createServicesResponse({
  data,
  total,
  distinctData,
  hasMore = false
}: {
  data: ServiceDomain.ServiceListItem[]
  total: number
  distinctData?: Array<Record<string, unknown>>
  hasMore?: boolean
}): ServiceDomain.ServiceGetListResponse {
  return {
    data,
    distinctData,
    metadata: {
      pagination: {
        type: 'offset',
        page: 1,
        size: 50,
        total,
        totalPages: Math.max(1, Math.ceil(total / 50)),
        hasMore
      },
      sort: [],
      filter: []
    }
  }
}

describe('ClaimFlowServicesV2Store', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll()
  })

  it('builds request from selected filters/sort model and maps API rows into entities', async () => {
    const environment = testContext.createEnvironment()
    const getServicesSpy = environment.spies.serviceV2RestService
      .spyFor('getServices')
      .mockResolvedValue(
        createServicesResponse({ data: [createService()], total: 1 })
      )

    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowServicesV2Store(rootStore)

    store.setSearchInput('SVC')
    store.setSelectedFilterValues('id', ['SVC-001'])
    store.updateSortModel({ colId: 'potentialAmount', sort: 'asc' })

    const result = await store.fetchRows(0, 50)

    expect(getServicesSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        startRow: 0,
        pageSize: 50,
        searchText: 'SVC',
        selectedFilters: {
          id: ['SVC-001']
        },
        sortModel: {
          colId: 'potentialAmount',
          sort: 'asc'
        }
      })
    )

    expect(result.totalRows).toBe(1)
    expect(result.rows).toHaveLength(1)
    expect(result.rows[0]).toBeInstanceOf(ClaimFlowV2ServiceEntity)
    expect(result.rows[0]?.payerName).toBe('Aetna')
    expect(result.rows[0]?.patientName).toBe('Jane Doe')
    expect(result.rows[0]?.id).toBe('SVC-001')
  })

  it('translates potential revenue selections into service field filter groups', async () => {
    const environment = testContext.createEnvironment()
    const getServicesSpy = environment.spies.serviceV2RestService
      .spyFor('getServices')
      .mockResolvedValue(createServicesResponse({ data: [], total: 0 }))

    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowServicesV2Store(rootStore)

    store.setSelectedFilterValues('potentialAmount', ['15k-50k'])

    await store.fetchRows(0, 50)

    expect(getServicesSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        selectedFilters: {},
        filterGroups: [
          [
            [
              {
                field: 'payment.potential_amount',
                operator: 'gte',
                value: '15000'
              },
              {
                field: 'payment.potential_amount',
                operator: 'lt',
                value: '50000'
              }
            ]
          ]
        ]
      })
    )
  })

  it('extracts distinct payer options from nested distinctData entries, deduplicating and sorting', async () => {
    const environment = testContext.createEnvironment()
    const getServicesSpy = environment.spies.serviceV2RestService
      .spyFor('getServices')
      .mockResolvedValue(
        createServicesResponse({
          data: [],
          total: 2,
          distinctData: [
            { payer: { name: 'Cigna' } },
            { payer: { name: 'Aetna' } },
            { payer: { name: 'Aetna' } }
          ]
        })
      )

    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowServicesV2Store(rootStore)

    const payerFilterConfig = store.filterConfigs.find(
      config => config.filterKey === 'payer'
    )

    if (!payerFilterConfig?.fetchOptions) {
      throw new Error('Expected payer filter with fetchOptions')
    }

    const options = await payerFilterConfig.fetchOptions('')

    expect(getServicesSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        startRow: 0,
        pageSize: 100,
        selectedFilters: {},
        distinctFields: ['payer.name']
      })
    )

    expect(options).toEqual({
      items: [
        { label: 'Aetna', value: 'Aetna' },
        { label: 'Cigna', value: 'Cigna' }
      ],
      hasMore: false,
      totalCount: 2
    })
  })

  it('passes search term as advanced contains filter when fetching distinct payer options', async () => {
    const environment = testContext.createEnvironment()
    const getServicesSpy = environment.spies.serviceV2RestService
      .spyFor('getServices')
      .mockResolvedValue(createServicesResponse({ data: [], total: 0 }))

    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowServicesV2Store(rootStore)

    const payerFilterConfig = store.filterConfigs.find(
      config => config.filterKey === 'payer'
    )

    if (!payerFilterConfig?.fetchOptions) {
      throw new Error('Expected payer filter with fetchOptions')
    }

    await payerFilterConfig.fetchOptions('aet')

    expect(getServicesSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        advancedFilters: [
          {
            field: 'payer.name',
            operator: 'contains',
            value: 'aet'
          }
        ]
      })
    )
  })

  it('fetches distinct id options directly from top-level distinctData entries', async () => {
    const environment = testContext.createEnvironment()
    const getServicesSpy = environment.spies.serviceV2RestService
      .spyFor('getServices')
      .mockResolvedValue(
        createServicesResponse({
          data: [],
          total: 3,
          distinctData: [
            { id: 'SVC-001' },
            { id: 'SVC-002' },
            { id: 'SVC-001' }
          ]
        })
      )

    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowServicesV2Store(rootStore)

    const idFilterConfig = store.filterConfigs.find(
      config => config.filterKey === 'id'
    )

    if (!idFilterConfig?.fetchOptions) {
      throw new Error('Expected id filter with fetchOptions')
    }

    const options = await idFilterConfig.fetchOptions('')

    expect(getServicesSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        startRow: 0,
        pageSize: 100,
        selectedFilters: {},
        distinctFields: ['id']
      })
    )

    // The flat-field path uses extractDistinctValues directly without deduplication;
    // both SVC-001 entries are preserved as returned by the backend.
    expect(options).toEqual({
      items: [
        { label: 'SVC-001', value: 'SVC-001' },
        { label: 'SVC-001', value: 'SVC-001' },
        { label: 'SVC-002', value: 'SVC-002' }
      ],
      hasMore: false,
      totalCount: 3
    })
  })

  it('passes search term as advanced contains filter when fetching distinct id options', async () => {
    const environment = testContext.createEnvironment()
    const getServicesSpy = environment.spies.serviceV2RestService
      .spyFor('getServices')
      .mockResolvedValue(createServicesResponse({ data: [], total: 0 }))

    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowServicesV2Store(rootStore)

    const idFilterConfig = store.filterConfigs.find(
      config => config.filterKey === 'id'
    )

    if (!idFilterConfig?.fetchOptions) {
      throw new Error('Expected id filter with fetchOptions')
    }

    await idFilterConfig.fetchOptions('SVC-0')

    expect(getServicesSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        distinctFields: ['id'],
        advancedFilters: [
          {
            field: 'id',
            operator: 'contains',
            value: 'SVC-0'
          }
        ]
      })
    )
  })

  it('maps URL persistence keys into selected filters and sort model', () => {
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowServicesV2Store(rootStore)

    store.applyUrlState(
      {
        serviceIds: ['SVC-001'],
        payerNames: ['Aetna'],
        sort: 'claimId',
        sortOrder: 'desc'
      },
      vi.fn()
    )

    expect(store.sortModel).toEqual({
      colId: 'claimId',
      sort: 'desc'
    })

    expect(store.selectedFilters).toEqual({
      id: ['SVC-001'],
      payer: ['Aetna']
    })
  })

  it('omits sort model when URL state contains no sort key', () => {
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowServicesV2Store(rootStore)

    store.applyUrlState(
      {
        serviceIds: ['SVC-002']
      },
      vi.fn()
    )

    expect(store.sortModel).toBeUndefined()
    expect(store.selectedFilters).toEqual({
      id: ['SVC-002']
    })
  })
})
