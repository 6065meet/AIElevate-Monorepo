import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ClaimsV2Domain } from '@/library-common-resources/validators/domains/ClaimsV2'
import { ClaimFlowV2ClaimEntity } from '@/src/entities/ClaimFlowV2ClaimEntity'
import { createTestContext } from '@/src/test/createTestContext'
import { ClaimFlowEncounterClaimsV2Store } from './ClaimFlowEncounterClaimsV2Store'

function createClaim(overrides?: Partial<ClaimsV2Domain.ClaimsV2ListItem>) {
  return ClaimsV2Domain.validators.ClaimsV2ListItemSchema.parse({
    id: 'claim-doc-001',
    claimId: 'CLM-001',
    payer: {
      id: 'payer-1',
      name: 'Aetna'
    },
    dateOfService: '2026-04-01',
    appealDeadline: '2026-04-20',
    potentialAmount: 1250,
    appealStatus: 'created',
    deniedServicesCount: 2,
    servicesCount: 4,
    lastUpdated: '2026-04-02T12:00:00.000Z',
    patient: {
      id: 'patient-1',
      name: 'Jane Doe'
    },
    ...overrides
  })
}

function createClaimsResponse({
  data,
  total,
  distinctData,
  hasMore = false
}: {
  data: ClaimsV2Domain.ClaimsV2ListItem[]
  total: number
  distinctData?: Array<Record<string, unknown>>
  hasMore?: boolean
}): ClaimsV2Domain.ClaimsV2GetListResponse {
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

describe('ClaimFlowEncounterClaimsV2Store', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll()
    vi.useRealTimers()
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-04-15T12:00:00.000Z'))
  })

  afterEach(() => {
    vi.clearAllTimers()
    vi.useRealTimers()
    vi.setSystemTime(new Date('2025-04-17T12:00:00Z'))
  })

  it('fetches encounter-scoped claims and maps API rows into entities', async () => {
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowEncounterClaimsV2Store(rootStore, 'ENC-001')

    const getEncounterClaimsSpy = environment.spies.encounterV2RestService
      .spyFor('getEncounterClaims')
      .mockResolvedValue(
        createClaimsResponse({ data: [createClaim()], total: 1 })
      )

    store.setSearchInput('CLM')
    store.setSelectedFilterValues('id', ['CLM-001'])
    store.setSelectedFilterValues('denialCodes', ['CO-45'])
    store.setSelectedFilterValues('dateOfService', [
      'gte:2026-04-01',
      'lt:2026-05-01'
    ])
    store.setSelectedFilterValues('sourceModifiedAt', [
      'gte:2026-04-02',
      'lt:2026-04-03'
    ])
    store.setSelectedFilterValues('patientName', ['Jane Doe'])
    store.setSelectedFilterValues('patientId', ['patient-1'])
    store.updateSortModel({ colId: 'sourceModifiedAt', sort: 'asc' })

    const result = await store.fetchRows(0, 50)

    expect(getEncounterClaimsSpy).toHaveBeenCalledWith(
      { encounterId: 'ENC-001' },
      expect.objectContaining({
        startRow: 0,
        pageSize: 50,
        searchText: 'CLM',
        selectedFilters: {
          id: ['CLM-001'],
          denialCodes: ['CO-45'],
          dateOfService: ['gte:2026-04-01', 'lt:2026-05-01'],
          sourceModifiedAt: ['gte:2026-04-02', 'lt:2026-04-03'],
          patientName: ['Jane Doe'],
          patientId: ['patient-1']
        },
        sortModel: {
          colId: 'sourceModifiedAt',
          sort: 'asc'
        }
      })
    )

    expect(result.totalRows).toBe(1)
    expect(result.rows).toHaveLength(1)
    expect(result.rows[0]).toBeInstanceOf(ClaimFlowV2ClaimEntity)
    expect(result.rows[0]?.id).toBe('claim-doc-001')
    expect(result.rows[0]?.claimDisplayId).toBe('CLM-001')
    expect(result.rows[0]?.denialCodes).toEqual([])
    expect(result.rows[0]?.payerName).toBe('Aetna')
    expect(result.rows[0]?.patientName).toBe('Jane Doe')
    expect(result.rows[0]?.patientId).toBe('patient-1')
  })

  it('translates potential revenue selections into grouped filters', async () => {
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowEncounterClaimsV2Store(rootStore, 'ENC-001')

    const getEncounterClaimsSpy = environment.spies.encounterV2RestService
      .spyFor('getEncounterClaims')
      .mockResolvedValue(createClaimsResponse({ data: [], total: 0 }))

    store.setSelectedFilterValues('id', ['CLM-001'])
    store.setSelectedFilterValues('potentialAmount', ['15k-50k', '500k+'])

    await store.fetchRows(0, 50)

    expect(getEncounterClaimsSpy).toHaveBeenCalledWith(
      { encounterId: 'ENC-001' },
      expect.objectContaining({
        selectedFilters: {
          id: ['CLM-001']
        },
        filterGroups: [
          [
            [
              {
                field: 'service_totals.potential_amount',
                operator: 'gte',
                value: '15000'
              },
              {
                field: 'service_totals.potential_amount',
                operator: 'lt',
                value: '50000'
              }
            ],
            [
              {
                field: 'service_totals.potential_amount',
                operator: 'gte',
                value: '500000'
              }
            ]
          ]
        ]
      })
    )
  })

  it('translates days-until-due selections into grouped filters', async () => {
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowEncounterClaimsV2Store(rootStore, 'ENC-001')

    const getEncounterClaimsSpy = environment.spies.encounterV2RestService
      .spyFor('getEncounterClaims')
      .mockResolvedValue(createClaimsResponse({ data: [], total: 0 }))

    store.setSelectedFilterValues('id', ['CLM-001'])
    store.setSelectedFilterValues('daysUntilDue', ['7-or-less', '30-plus'])

    await store.fetchRows(0, 50)

    expect(getEncounterClaimsSpy).toHaveBeenCalledWith(
      { encounterId: 'ENC-001' },
      expect.objectContaining({
        selectedFilters: {
          id: ['CLM-001']
        },
        filterGroups: [
          [
            [
              {
                field: 'appeal_deadline_computed',
                operator: 'lt',
                value: '2026-04-23'
              }
            ],
            [
              {
                field: 'appeal_deadline_computed',
                operator: 'gte',
                value: '2026-05-15'
              }
            ]
          ]
        ]
      })
    )
  })

  it('translates denied-services-count selections into grouped filters', async () => {
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowEncounterClaimsV2Store(rootStore, 'ENC-001')

    const getEncounterClaimsSpy = environment.spies.encounterV2RestService
      .spyFor('getEncounterClaims')
      .mockResolvedValue(createClaimsResponse({ data: [], total: 0 }))

    store.setSelectedFilterValues('id', ['CLM-001'])
    store.setSelectedFilterValues('deniedServicesCount', [
      '4-to-7',
      '8-or-more'
    ])

    await store.fetchRows(0, 50)

    expect(getEncounterClaimsSpy).toHaveBeenCalledWith(
      { encounterId: 'ENC-001' },
      expect.objectContaining({
        selectedFilters: {
          id: ['CLM-001']
        },
        filterGroups: [
          [
            [
              {
                field: 'denied_services_count',
                operator: 'gte',
                value: '4'
              },
              {
                field: 'denied_services_count',
                operator: 'lt',
                value: '8'
              }
            ],
            [
              {
                field: 'denied_services_count',
                operator: 'gte',
                value: '8'
              }
            ]
          ]
        ]
      })
    )
  })

  it('translates services-count selections into grouped filters', async () => {
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowEncounterClaimsV2Store(rootStore, 'ENC-001')

    const getEncounterClaimsSpy = environment.spies.encounterV2RestService
      .spyFor('getEncounterClaims')
      .mockResolvedValue(createClaimsResponse({ data: [], total: 0 }))

    store.setSelectedFilterValues('id', ['CLM-001'])
    store.setSelectedFilterValues('servicesCount', ['4-to-7', '8-or-more'])

    await store.fetchRows(0, 50)

    expect(getEncounterClaimsSpy).toHaveBeenCalledWith(
      { encounterId: 'ENC-001' },
      expect.objectContaining({
        selectedFilters: {
          id: ['CLM-001']
        },
        filterGroups: [
          [
            [
              {
                field: 'services_count',
                operator: 'gte',
                value: '4'
              },
              {
                field: 'services_count',
                operator: 'lt',
                value: '8'
              }
            ],
            [
              {
                field: 'services_count',
                operator: 'gte',
                value: '8'
              }
            ]
          ]
        ]
      })
    )
  })

  it('extracts distinct payer options from nested distinctData entries', async () => {
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowEncounterClaimsV2Store(rootStore, 'ENC-001')

    const getEncounterClaimsSpy = environment.spies.encounterV2RestService
      .spyFor('getEncounterClaims')
      .mockResolvedValue(
        createClaimsResponse({
          data: [],
          total: 2,
          distinctData: [
            { payer: { name: 'Cigna' } },
            { payer: { name: 'Aetna' } },
            { payer: { name: 'Aetna' } }
          ]
        })
      )

    const payerFilterConfig = store.filterConfigs.find(
      config => config.filterKey === 'payerName'
    )

    if (!payerFilterConfig?.fetchOptions) {
      throw new Error('Expected payerName filter with fetchOptions')
    }

    const options = await payerFilterConfig.fetchOptions('')

    expect(getEncounterClaimsSpy).toHaveBeenCalledWith(
      { encounterId: 'ENC-001' },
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

  it('passes search term as advanced contains filter when fetching distinct options', async () => {
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowEncounterClaimsV2Store(rootStore, 'ENC-001')

    const getEncounterClaimsSpy = environment.spies.encounterV2RestService
      .spyFor('getEncounterClaims')
      .mockResolvedValue(createClaimsResponse({ data: [], total: 0 }))

    const payerFilterConfig = store.filterConfigs.find(
      config => config.filterKey === 'payerName'
    )

    if (!payerFilterConfig?.fetchOptions) {
      throw new Error('Expected payerName filter with fetchOptions')
    }

    await payerFilterConfig.fetchOptions('aet')

    expect(getEncounterClaimsSpy).toHaveBeenCalledWith(
      { encounterId: 'ENC-001' },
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

  it('extracts distinct denial-code options from array-backed distinct data', async () => {
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowEncounterClaimsV2Store(rootStore, 'ENC-001')

    const getEncounterClaimsSpy = environment.spies.encounterV2RestService
      .spyFor('getEncounterClaims')
      .mockResolvedValue(
        createClaimsResponse({
          data: [],
          total: 2,
          distinctData: [
            { 'denial_code_items.code': 'CO-18' },
            { 'denial_code_items.code': 'CO-96' },
            { 'denial_code_items.code': 'CO-18' }
          ]
        })
      )

    const denialCodesFilterConfig = store.filterConfigs.find(
      config => config.filterKey === 'denialCodes'
    )

    if (!denialCodesFilterConfig?.fetchOptions) {
      throw new Error('Expected denialCodes filter with fetchOptions')
    }

    const options = await denialCodesFilterConfig.fetchOptions('')

    expect(getEncounterClaimsSpy).toHaveBeenCalledWith(
      { encounterId: 'ENC-001' },
      expect.objectContaining({
        startRow: 0,
        pageSize: 100,
        selectedFilters: {},
        distinctFields: ['denial_code_items.code']
      })
    )

    expect(options).toEqual({
      items: [
        { label: 'CO-18', value: 'CO-18' },
        { label: 'CO-96', value: 'CO-96' }
      ],
      hasMore: false,
      totalCount: 2
    })
  })

  it('matches the claims-list filter order except for encounterId', () => {
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowEncounterClaimsV2Store(rootStore, 'ENC-001')

    expect(store.filterConfigs.map(config => config.filterKey)).toEqual([
      'potentialAmount',
      'daysUntilDue',
      'deniedServicesCount',
      'servicesCount',
      'payerName',
      'appealStatus',
      'dateOfService',
      'appealDeadline',
      'denialCodes',
      'id',
      'patientName',
      'patientId',
      'sourceModifiedAt'
    ])

    const dateOfServiceFilterConfig = store.filterConfigs.find(
      config => config.filterKey === 'dateOfService'
    )

    expect(dateOfServiceFilterConfig?.filterType).toBe('dateRange')
    expect(dateOfServiceFilterConfig?.fetchOptions).toBeUndefined()

    const sourceModifiedAtFilterConfig = store.filterConfigs.find(
      config => config.filterKey === 'sourceModifiedAt'
    )

    expect(sourceModifiedAtFilterConfig?.filterType).toBe('dateRange')
    expect(sourceModifiedAtFilterConfig?.fetchOptions).toBeUndefined()

    const daysUntilDueFilterConfig = store.filterConfigs.find(
      config => config.filterKey === 'daysUntilDue'
    )

    expect(daysUntilDueFilterConfig?.fetchOptions).toBeUndefined()
    expect(daysUntilDueFilterConfig?.staticOptions).toEqual([
      { label: '7 days or less', value: '7-or-less' },
      { label: '8 to 14 days', value: '8-to-14' },
      { label: '15 to 29 days', value: '15-to-29' },
      { label: '30+ days', value: '30-plus' }
    ])

    const appealStatusFilterConfig = store.filterConfigs.find(
      config => config.filterKey === 'appealStatus'
    )

    expect(appealStatusFilterConfig?.fetchOptions).toBeUndefined()
    expect(appealStatusFilterConfig?.staticOptions).toEqual([
      { label: 'Created', value: 'created' },
      { label: 'Submitted', value: 'submitted' },
      { label: 'Approved', value: 'approved' },
      { label: 'Denied', value: 'denied' }
    ])

    const deniedServicesCountFilterConfig = store.filterConfigs.find(
      config => config.filterKey === 'deniedServicesCount'
    )

    expect(deniedServicesCountFilterConfig?.fetchOptions).toBeUndefined()
    expect(deniedServicesCountFilterConfig?.staticOptions).toEqual([
      { label: '3 or less', value: '3-or-less' },
      { label: '4 to 7', value: '4-to-7' },
      { label: '8 or more', value: '8-or-more' }
    ])

    const servicesCountFilterConfig = store.filterConfigs.find(
      config => config.filterKey === 'servicesCount'
    )

    expect(servicesCountFilterConfig?.fetchOptions).toBeUndefined()
    expect(servicesCountFilterConfig?.staticOptions).toEqual([
      { label: '3 or less', value: '3-or-less' },
      { label: '4 to 7', value: '4-to-7' },
      { label: '8 or more', value: '8-or-more' }
    ])
  })

  it('extracts distinct patient name options from nested distinct data', async () => {
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowEncounterClaimsV2Store(rootStore, 'ENC-001')

    const getEncounterClaimsSpy = environment.spies.encounterV2RestService
      .spyFor('getEncounterClaims')
      .mockResolvedValue(
        createClaimsResponse({
          data: [],
          total: 2,
          distinctData: [
            { patient_name_full: 'Doe, Jane' },
            { patient_name_full: 'Smith, John' },
            { patient_name_full: 'Doe, Jane' }
          ]
        })
      )

    const patientNameFilterConfig = store.filterConfigs.find(
      config => config.filterKey === 'patientName'
    )

    if (!patientNameFilterConfig?.fetchOptions) {
      throw new Error('Expected patientName filter with fetchOptions')
    }

    const options = await patientNameFilterConfig.fetchOptions('')

    expect(getEncounterClaimsSpy).toHaveBeenCalledWith(
      { encounterId: 'ENC-001' },
      expect.objectContaining({
        startRow: 0,
        pageSize: 100,
        selectedFilters: {},
        distinctFields: ['patient_name_full']
      })
    )

    expect(options).toEqual({
      items: [
        { label: 'Doe, Jane', value: 'Doe, Jane' },
        { label: 'Smith, John', value: 'Smith, John' }
      ],
      hasMore: false,
      totalCount: 2
    })
  })

  it('maps URL persistence keys into selected filters and sort model', () => {
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowEncounterClaimsV2Store(rootStore, 'ENC-001')

    store.applyUrlState(
      {
        claimIds: ['CLM-001'],
        denialCodes: ['CO-45', 'M-51'],
        dateOfServices: ['gte:2026-04-01', 'lt:2026-05-01'],
        lastUpdatedDates: ['gte:2026-04-02', 'lt:2026-04-03'],
        patientNames: ['Jane Doe'],
        patientIds: ['patient-1'],
        payerNames: ['Aetna'],
        appealStatuses: ['approved', 'denied'],
        potentialRevenueRanges: ['15k-50k', '500k+'],
        daysUntilDueRanges: ['7-or-less', '30-plus'],
        deniedServicesCountRanges: ['4-to-7'],
        servicesCountRanges: ['8-or-more'],
        sort: 'sourceModifiedAt',
        sortOrder: 'desc'
      },
      vi.fn()
    )

    expect(store.sortModel).toEqual({
      colId: 'sourceModifiedAt',
      sort: 'desc'
    })

    expect(store.selectedFilters).toEqual({
      id: ['CLM-001'],
      denialCodes: ['CO-45', 'M-51'],
      dateOfService: ['gte:2026-04-01', 'lt:2026-05-01'],
      sourceModifiedAt: ['gte:2026-04-02', 'lt:2026-04-03'],
      patientName: ['Jane Doe'],
      patientId: ['patient-1'],
      payerName: ['Aetna'],
      appealStatus: ['approved', 'denied'],
      potentialAmount: ['15k-50k', '500k+'],
      daysUntilDue: ['7-or-less', '30-plus'],
      deniedServicesCount: ['4-to-7'],
      servicesCount: ['8-or-more']
    })
  })
})
