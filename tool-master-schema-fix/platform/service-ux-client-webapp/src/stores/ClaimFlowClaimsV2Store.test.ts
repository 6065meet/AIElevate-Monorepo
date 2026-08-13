import type { CalendarDate } from '@internationalized/date'
import type { RangeValue } from '@react-types/shared'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ClaimsV2Domain } from '@/library-common-resources/validators/domains/ClaimsV2'
import { BASIC_DATE_RANGE_PICKER_STANDARD_RANGES } from '@/service-design-system'
import { ClaimFlowV2ClaimEntity } from '@/src/entities/ClaimFlowV2ClaimEntity'
import { createTestContext } from '@/src/test/createTestContext'
import { ClaimFlowClaimsV2Store } from './ClaimFlowClaimsV2Store'

function createClaim(overrides?: Partial<ClaimsV2Domain.ClaimsV2ListItem>) {
  return ClaimsV2Domain.validators.ClaimsV2ListItemSchema.parse({
    id: 'claim-doc-001',
    claimId: 'CLM-001',
    encounter: {
      id: 'ENC-001'
    },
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

function getThisMonthRange(): RangeValue<CalendarDate> {
  const thisMonthRange = BASIC_DATE_RANGE_PICKER_STANDARD_RANGES.find(
    range => range.id === 'this-month'
  )?.range

  if (!thisMonthRange) {
    throw new Error('Expected the this-month range to exist')
  }

  return thisMonthRange
}

function toDateRangeFilterValues(range: RangeValue<CalendarDate>): string[] {
  return [
    `gte:${range.start.toString()}`,
    `lt:${range.end.add({ days: 1 }).toString()}`
  ]
}

describe('ClaimFlowClaimsV2Store', () => {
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

  it('builds request from selected filters/sort model and maps API rows into entities', async () => {
    const environment = testContext.createEnvironment()
    const getClaimsSpy = environment.spies.claimsV2RestService
      .spyFor('getClaims')
      .mockResolvedValue(
        createClaimsResponse({ data: [createClaim()], total: 1 })
      )

    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowClaimsV2Store(rootStore)

    store.setSearchInput('CLM')
    store.setSelectedFilterValues('id', ['CLM-001'])
    store.setSelectedFilterValues('denialCodes', ['CO-45'])
    store.setSelectedFilterValues('patientName', ['Doe, Jane'])
    store.setSelectedFilterValues('dateOfService', [
      'gte:2026-04-01',
      'lt:2026-05-01'
    ])
    store.setSelectedFilterValues('sourceModifiedAt', [
      'gte:2026-04-02',
      'lt:2026-04-03'
    ])
    store.updateSortModel({ colId: 'sourceModifiedAt', sort: 'asc' })

    const result = await store.fetchRows(0, 50)

    expect(getClaimsSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        startRow: 0,
        pageSize: 50,
        searchText: 'CLM',
        selectedFilters: {
          id: ['CLM-001'],
          denialCodes: ['CO-45'],
          patientName: ['Doe, Jane'],
          dateOfService: ['gte:2026-04-01', 'lt:2026-05-01'],
          sourceModifiedAt: ['gte:2026-04-02', 'lt:2026-04-03']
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
    expect(result.rows[0]?.encounterId).toBe('ENC-001')
    expect(result.rows[0]?.payerName).toBe('Aetna')
    expect(result.rows[0]?.patientName).toBe('Jane Doe')
  })

  it('sends the global organization picker selection on the claims request', async () => {
    const environment = testContext.createEnvironment()
    const getClaimsSpy = environment.spies.claimsV2RestService
      .spyFor('getClaims')
      .mockResolvedValue(createClaimsResponse({ data: [], total: 0 }))

    const { rootStore } = testContext.createStores()
    rootStore.stores.organizationsStore.setIds(['org-1', 'org-2'])

    const store = new ClaimFlowClaimsV2Store(rootStore)
    await store.fetchRows(0, 50)

    expect(getClaimsSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationIds: ['org-1', 'org-2']
      })
    )
  })

  it('omits organizationIds when no organization is selected (all accessible orgs)', async () => {
    const environment = testContext.createEnvironment()
    const getClaimsSpy = environment.spies.claimsV2RestService
      .spyFor('getClaims')
      .mockResolvedValue(createClaimsResponse({ data: [], total: 0 }))

    const { rootStore } = testContext.createStores()
    rootStore.stores.organizationsStore.setIds(null)

    const store = new ClaimFlowClaimsV2Store(rootStore)
    await store.fetchRows(0, 50)

    expect(getClaimsSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationIds: undefined
      })
    )
  })

  it('refreshes the claims grid when the organization picker selection changes', () => {
    testContext.createEnvironment()

    const { rootStore } = testContext.createStores()
    // The grid that reacts is the RootStore singleton the picker pushes to — not an
    // ad-hoc instance — so spy on the singleton wired into OrganizationsStore.
    const refreshGridSpy = vi
      .spyOn(rootStore.stores.claimFlowClaimsV2Store, 'refreshGrid')
      .mockImplementation(() => {})

    rootStore.stores.organizationsStore.setIds(['org-9'])

    expect(refreshGridSpy).toHaveBeenCalled()
  })

  it('translates potential revenue selections into grouped filters', async () => {
    const environment = testContext.createEnvironment()
    const getClaimsSpy = environment.spies.claimsV2RestService
      .spyFor('getClaims')
      .mockResolvedValue(createClaimsResponse({ data: [], total: 0 }))

    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowClaimsV2Store(rootStore)

    store.setSelectedFilterValues('id', ['CLM-001'])
    store.setSelectedFilterValues('potentialAmount', ['15k-50k', '500k+'])

    await store.fetchRows(0, 50)

    expect(getClaimsSpy).toHaveBeenCalledWith(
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

  it('translates days-until-due selections into grouped filters and combines them with potential revenue', async () => {
    const environment = testContext.createEnvironment()
    const getClaimsSpy = environment.spies.claimsV2RestService
      .spyFor('getClaims')
      .mockResolvedValue(createClaimsResponse({ data: [], total: 0 }))

    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowClaimsV2Store(rootStore)

    store.setSelectedFilterValues('id', ['CLM-001'])
    store.setSelectedFilterValues('potentialAmount', ['15k-50k'])
    store.setSelectedFilterValues('daysUntilDue', ['7-or-less', '30-plus'])

    await store.fetchRows(0, 50)

    expect(getClaimsSpy).toHaveBeenCalledWith(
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
            ]
          ],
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
    const getClaimsSpy = environment.spies.claimsV2RestService
      .spyFor('getClaims')
      .mockResolvedValue(createClaimsResponse({ data: [], total: 0 }))

    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowClaimsV2Store(rootStore)

    store.setSelectedFilterValues('id', ['CLM-001'])
    store.setSelectedFilterValues('deniedServicesCount', [
      '3-or-less',
      '8-or-more'
    ])

    await store.fetchRows(0, 50)

    expect(getClaimsSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        selectedFilters: {
          id: ['CLM-001']
        },
        filterGroups: [
          [
            [
              {
                field: 'denied_services_count',
                operator: 'lt',
                value: '4'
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
    const getClaimsSpy = environment.spies.claimsV2RestService
      .spyFor('getClaims')
      .mockResolvedValue(createClaimsResponse({ data: [], total: 0 }))

    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowClaimsV2Store(rootStore)

    store.setSelectedFilterValues('id', ['CLM-001'])
    store.setSelectedFilterValues('servicesCount', ['3-or-less', '8-or-more'])

    await store.fetchRows(0, 50)

    expect(getClaimsSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        selectedFilters: {
          id: ['CLM-001']
        },
        filterGroups: [
          [
            [
              {
                field: 'services_count',
                operator: 'lt',
                value: '4'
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
    const getClaimsSpy = environment.spies.claimsV2RestService
      .spyFor('getClaims')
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

    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowClaimsV2Store(rootStore)

    const payerFilterConfig = store.filterConfigs.find(
      config => config.filterKey === 'payerName'
    )

    if (!payerFilterConfig?.fetchOptions) {
      throw new Error('Expected payerName filter with fetchOptions')
    }

    const options = await payerFilterConfig.fetchOptions('')

    expect(getClaimsSpy).toHaveBeenCalledWith(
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

  it('extracts distinct encounter options from nested distinctData entries', async () => {
    const environment = testContext.createEnvironment()
    const getClaimsSpy = environment.spies.claimsV2RestService
      .spyFor('getClaims')
      .mockResolvedValue(
        createClaimsResponse({
          data: [],
          total: 2,
          distinctData: [
            { encounter: { id: 'ENC-002' } },
            { encounter: { id: 'ENC-001' } },
            { encounter: { id: 'ENC-001' } }
          ]
        })
      )

    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowClaimsV2Store(rootStore)

    const encounterFilterConfig = store.filterConfigs.find(
      config => config.filterKey === 'encounterId'
    )

    if (!encounterFilterConfig?.fetchOptions) {
      throw new Error('Expected encounterId filter with fetchOptions')
    }

    const options = await encounterFilterConfig.fetchOptions('')

    expect(getClaimsSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        startRow: 0,
        pageSize: 100,
        selectedFilters: {},
        distinctFields: ['encounter.id']
      })
    )

    expect(options).toEqual({
      items: [
        { label: 'ENC-001', value: 'ENC-001' },
        { label: 'ENC-002', value: 'ENC-002' }
      ],
      hasMore: false,
      totalCount: 2
    })
  })

  it('extracts distinct patient options from nested distinctData entries', async () => {
    const environment = testContext.createEnvironment()
    const getClaimsSpy = environment.spies.claimsV2RestService
      .spyFor('getClaims')
      .mockResolvedValue(
        createClaimsResponse({
          data: [],
          total: 2,
          distinctData: [
            { patient: { id: 'PAT-002' } },
            { patient: { id: 'PAT-001' } },
            { patient: { id: 'PAT-001' } }
          ]
        })
      )

    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowClaimsV2Store(rootStore)

    const patientFilterConfig = store.filterConfigs.find(
      config => config.filterKey === 'patientId'
    )

    if (!patientFilterConfig?.fetchOptions) {
      throw new Error('Expected patientId filter with fetchOptions')
    }

    const options = await patientFilterConfig.fetchOptions('')

    expect(getClaimsSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        startRow: 0,
        pageSize: 100,
        selectedFilters: {},
        distinctFields: ['patient.id']
      })
    )

    expect(options).toEqual({
      items: [
        { label: 'PAT-001', value: 'PAT-001' },
        { label: 'PAT-002', value: 'PAT-002' }
      ],
      hasMore: false,
      totalCount: 2
    })
  })

  it('extracts distinct patient-name options from nested distinctData entries', async () => {
    const environment = testContext.createEnvironment()
    const getClaimsSpy = environment.spies.claimsV2RestService
      .spyFor('getClaims')
      .mockResolvedValue(
        createClaimsResponse({
          data: [],
          total: 2,
          distinctData: [
            { patient_name_full: 'Doe, Jane' },
            { patient_name_full: 'Brown, Alex' },
            { patient_name_full: 'Doe, Jane' }
          ]
        })
      )

    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowClaimsV2Store(rootStore)

    const patientNameFilterConfig = store.filterConfigs.find(
      config => config.filterKey === 'patientName'
    )

    if (!patientNameFilterConfig?.fetchOptions) {
      throw new Error('Expected patientName filter with fetchOptions')
    }

    const options = await patientNameFilterConfig.fetchOptions('')

    expect(getClaimsSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        startRow: 0,
        pageSize: 100,
        selectedFilters: {},
        distinctFields: ['patient_name_full']
      })
    )

    expect(options).toEqual({
      items: [
        { label: 'Brown, Alex', value: 'Brown, Alex' },
        { label: 'Doe, Jane', value: 'Doe, Jane' }
      ],
      hasMore: false,
      totalCount: 2
    })
  })

  it('extracts distinct denial-code options from array-backed distinct data', async () => {
    const environment = testContext.createEnvironment()
    const getClaimsSpy = environment.spies.claimsV2RestService
      .spyFor('getClaims')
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

    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowClaimsV2Store(rootStore)

    const denialCodesFilterConfig = store.filterConfigs.find(
      config => config.filterKey === 'denialCodes'
    )

    if (!denialCodesFilterConfig?.fetchOptions) {
      throw new Error('Expected denialCodes filter with fetchOptions')
    }

    const options = await denialCodesFilterConfig.fetchOptions('')

    expect(getClaimsSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        startRow: 0,
        pageSize: 100,
        selectedFilters: {},
        distinctFields: ['denial_code_items.code']
      })
    )

    // Options come straight from the distinct facet — nothing is pinned. The
    // '(unknown)' sentinel is a real stored value in denial_code_items.code, so it
    // would appear here only when the data actually contains code-less denials.
    expect(options).toEqual({
      items: [
        { label: 'CO-18', value: 'CO-18' },
        { label: 'CO-96', value: 'CO-96' }
      ],
      hasMore: false,
      totalCount: 2
    })
  })

  it('forwards the requested distinct-options page and exposes hasMore', async () => {
    const environment = testContext.createEnvironment()
    const getClaimsSpy = environment.spies.claimsV2RestService
      .spyFor('getClaims')
      .mockResolvedValue(
        createClaimsResponse({
          data: [],
          total: 120,
          distinctData: [{ payer: { name: 'Delta Dental' } }],
          hasMore: true
        })
      )

    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowClaimsV2Store(rootStore)

    const payerFilterConfig = store.filterConfigs.find(
      config => config.filterKey === 'payerName'
    )

    if (!payerFilterConfig?.fetchOptions) {
      throw new Error('Expected payerName filter with fetchOptions')
    }

    const options = await payerFilterConfig.fetchOptions('', 2)

    expect(getClaimsSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        startRow: 200,
        pageSize: 100,
        distinctFields: ['payer.name']
      })
    )

    expect(options).toEqual({
      items: [{ label: 'Delta Dental', value: 'Delta Dental' }],
      hasMore: true,
      totalCount: 120
    })
  })

  it('passes search term as advanced contains filter when fetching distinct options', async () => {
    const environment = testContext.createEnvironment()
    const getClaimsSpy = environment.spies.claimsV2RestService
      .spyFor('getClaims')
      .mockResolvedValue(createClaimsResponse({ data: [], total: 0 }))

    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowClaimsV2Store(rootStore)

    const payerFilterConfig = store.filterConfigs.find(
      config => config.filterKey === 'payerName'
    )

    if (!payerFilterConfig?.fetchOptions) {
      throw new Error('Expected payerName filter with fetchOptions')
    }

    await payerFilterConfig.fetchOptions('aet')

    expect(getClaimsSpy).toHaveBeenCalledWith(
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

  it('creates the claims-list filters in the configured order', () => {
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowClaimsV2Store(rootStore)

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
      'encounterId',
      'patientName',
      'patientId',
      'sourceModifiedAt'
    ])

    const dateOfServiceFilterConfig = store.filterConfigs.find(
      config => config.filterKey === 'dateOfService'
    )

    expect(dateOfServiceFilterConfig?.filterType).toBe('dateRange')
    expect(dateOfServiceFilterConfig?.fetchOptions).toBeUndefined()

    const lastUpdatedFilterConfig = store.filterConfigs.find(
      config => config.filterKey === 'sourceModifiedAt'
    )

    expect(lastUpdatedFilterConfig?.filterType).toBe('dateRange')
    expect(lastUpdatedFilterConfig?.fetchOptions).toBeUndefined()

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

  it('maps URL persistence keys into selected filters and sort model', () => {
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowClaimsV2Store(rootStore)
    const thisMonthRange = getThisMonthRange()
    const customDateOfServiceRange: RangeValue<CalendarDate> = {
      start: thisMonthRange.start.add({ days: 1 }),
      end: thisMonthRange.start.add({ days: 2 })
    }

    store.applyUrlState(
      {
        claimIds: ['CLM-001'],
        denialCodes: ['CO-45', 'M-51'],
        encounterIds: ['ENC-001'],
        dateOfServices: toDateRangeFilterValues(customDateOfServiceRange),
        lastUpdatedDates: toDateRangeFilterValues(thisMonthRange),
        patientNames: ['Doe, Jane'],
        patientIds: ['PAT-001'],
        payerNames: ['Aetna'],
        appealStatuses: ['approved', 'denied'],
        potentialRevenueRanges: ['15k-50k', '500k+'],
        daysUntilDueRanges: ['7-or-less', '30-plus'],
        deniedServicesCountRanges: ['3-or-less', '8-or-more'],
        servicesCountRanges: ['4-to-7'],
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
      encounterId: ['ENC-001'],
      dateOfService: toDateRangeFilterValues(customDateOfServiceRange),
      sourceModifiedAt: toDateRangeFilterValues(thisMonthRange),
      patientName: ['Doe, Jane'],
      patientId: ['PAT-001'],
      payerName: ['Aetna'],
      appealStatus: ['approved', 'denied'],
      potentialAmount: ['15k-50k', '500k+'],
      daysUntilDue: ['7-or-less', '30-plus'],
      deniedServicesCount: ['3-or-less', '8-or-more'],
      servicesCount: ['4-to-7']
    })

    expect(store.getSelectedDateRangeId('dateOfService')).toBe('custom')
    expect(store.getSelectedDateRangeId('sourceModifiedAt')).toBe('this-month')
  })

  it('keeps an explicitly selected custom range id during the current page view', () => {
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowClaimsV2Store(rootStore)
    const thisMonthRange = getThisMonthRange()
    const selectedFilterValues = toDateRangeFilterValues(thisMonthRange)

    store.setSelectedDateRangeId('sourceModifiedAt', 'custom')
    store.setSelectedFilterValues('sourceModifiedAt', selectedFilterValues)
    store.applyUrlState(
      {
        lastUpdatedDates: selectedFilterValues
      },
      vi.fn()
    )

    expect(store.getSelectedDateRangeId('sourceModifiedAt')).toBe('custom')
  })

  it('keeps an explicitly selected custom range id across intermediate empty URL states', () => {
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowClaimsV2Store(rootStore)
    const thisMonthRange = getThisMonthRange()
    const selectedFilterValues = toDateRangeFilterValues(thisMonthRange)

    store.setSelectedDateRangeId('sourceModifiedAt', 'custom')

    store.applyUrlState({}, vi.fn())
    store.applyUrlState(
      {
        lastUpdatedDates: selectedFilterValues
      },
      vi.fn()
    )

    expect(store.getSelectedDateRangeId('sourceModifiedAt')).toBe('custom')
  })
})
