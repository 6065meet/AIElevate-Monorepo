import type { CalendarDate } from '@internationalized/date'
import type { RangeValue } from '@react-types/shared'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { EncounterDomain } from '@/library-common-resources/validators/domains/Encounter'
import { BASIC_DATE_RANGE_PICKER_STANDARD_RANGES } from '@/service-design-system'
import { ClaimFlowV2EncounterEntity } from '@/src/entities/ClaimFlowV2EncounterEntity'
import { createTestContext } from '@/src/test/createTestContext'
import { ClaimFlowEncountersV2Store } from './ClaimFlowEncountersV2Store'

function createEncounter(
  overrides?: Partial<EncounterDomain.EncounterListItem>
): EncounterDomain.EncounterListItem {
  return {
    id: 'ENC-001',
    payer: {
      id: 'payer-1',
      name: 'Aetna'
    },
    dateOfService: '2026-04-01',
    appealDeadline: '2026-04-06',
    potentialAmount: 1250,
    billedAmount: 5000,
    paidAmount: 3000,
    deniedAmount: 1000,
    lastUpdated: '2026-04-02T12:00:00.000Z',
    deniedServicesCount: 2,
    servicesCount: 4,
    status: 'mixed',
    patientName: 'Doe, Jane',
    patientId: 'PAT-001',
    ...overrides
  }
}

function createEncountersResponse({
  data,
  total,
  distinctData,
  hasMore = false
}: {
  data: EncounterDomain.EncounterListItem[]
  total: number
  distinctData?: Array<Record<string, unknown>>
  hasMore?: boolean
}): EncounterDomain.EncounterGetListResponse {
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

function toUtcDateStringOffset(days: number): string {
  const now = new Date()
  const date = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  )
  date.setUTCDate(date.getUTCDate() + days)

  return date.toISOString().slice(0, 10)
}

describe('ClaimFlowEncountersV2Store', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll()
  })

  it('builds request from selected filters/sort model and maps API rows into entities', async () => {
    const environment = testContext.createEnvironment()
    const getEncountersSpy = environment.spies.encounterV2RestService
      .spyFor('getEncounters')
      .mockResolvedValue(
        createEncountersResponse({ data: [createEncounter()], total: 1 })
      )

    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowEncountersV2Store(rootStore)

    store.setSearchInput('ENC')
    store.setSelectedFilterValues('encounterId', ['ENC-001'])
    store.setSelectedFilterValues('denialCodes', ['CO-45'])
    store.setSelectedFilterValues('patientName', ['Doe, Jane'])
    store.setSelectedFilterValues('patientId', ['PAT-001'])
    store.setSelectedFilterValues('dateOfService', [
      'gte:2026-04-01',
      'lt:2026-05-01'
    ])
    store.setSelectedFilterValues('lastUpdated', [
      'gte:2026-04-02',
      'lt:2026-04-03'
    ])
    store.setSelectedFilterValues('status', ['mixed'])
    store.updateSortModel({ colId: 'potentialAmount', sort: 'asc' })

    const result = await store.fetchRows(0, 50)

    expect(getEncountersSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        startRow: 0,
        pageSize: 50,
        searchText: 'ENC',
        selectedFilters: {
          encounterId: ['ENC-001'],
          denialCodes: ['CO-45'],
          patientName: ['Doe, Jane'],
          patientId: ['PAT-001'],
          dateOfService: ['gte:2026-04-01', 'lt:2026-05-01'],
          lastUpdated: ['gte:2026-04-02', 'lt:2026-04-03'],
          status: ['mixed']
        },
        sortModel: {
          colId: 'potentialAmount',
          sort: 'asc'
        }
      })
    )

    expect(result.totalRows).toBe(1)
    expect(result.rows).toHaveLength(1)
    expect(result.rows[0]).toBeInstanceOf(ClaimFlowV2EncounterEntity)
    expect(result.rows[0]?.payerName).toBe('Aetna')
    expect(result.rows[0]?.denialCodes).toEqual([])
    expect(result.rows[0]?.patientName).toBe('Doe, Jane')
    expect(result.rows[0]?.patientId).toBe('PAT-001')
  })

  it('creates the encounters filters in the configured order', () => {
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowEncountersV2Store(rootStore)

    expect(store.filterConfigs.map(config => config.filterKey)).toEqual([
      'potentialAmount',
      'daysUntilDue',
      'deniedServicesCount',
      'servicesCount',
      'payerName',
      'status',
      'dateOfService',
      'denialCodes',
      'encounterId',
      'patientName',
      'patientId',
      'lastUpdated'
    ])

    const dateOfServiceFilterConfig = store.filterConfigs.find(
      config => config.filterKey === 'dateOfService'
    )

    expect(dateOfServiceFilterConfig?.filterType).toBe('dateRange')
    expect(dateOfServiceFilterConfig?.fetchOptions).toBeUndefined()

    const lastUpdatedFilterConfig = store.filterConfigs.find(
      config => config.filterKey === 'lastUpdated'
    )

    expect(lastUpdatedFilterConfig?.filterType).toBe('dateRange')
    expect(lastUpdatedFilterConfig?.fetchOptions).toBeUndefined()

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

  it('builds static encounter status options', () => {
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowEncountersV2Store(rootStore)

    const statusFilterConfig = store.filterConfigs.find(
      config => config.filterKey === 'status'
    )

    expect(statusFilterConfig?.staticOptions).toEqual([
      { label: 'Created', value: 'created' },
      { label: 'Approved', value: 'approved' },
      { label: 'Submitted', value: 'submitted' },
      { label: 'Denied', value: 'denied' },
      { label: 'Mixed', value: 'mixed' }
    ])
  })

  it('translates potential revenue selections into grouped filters', async () => {
    const environment = testContext.createEnvironment()
    const getEncountersSpy = environment.spies.encounterV2RestService
      .spyFor('getEncounters')
      .mockResolvedValue(createEncountersResponse({ data: [], total: 0 }))

    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowEncountersV2Store(rootStore)

    store.setSelectedFilterValues('encounterId', ['ENC-001'])
    store.setSelectedFilterValues('potentialAmount', ['15k-50k', '500k+'])

    await store.fetchRows(0, 50)

    expect(getEncountersSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        selectedFilters: {
          encounterId: ['ENC-001']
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
    const getEncountersSpy = environment.spies.encounterV2RestService
      .spyFor('getEncounters')
      .mockResolvedValue(createEncountersResponse({ data: [], total: 0 }))

    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowEncountersV2Store(rootStore)

    store.setSelectedFilterValues('encounterId', ['ENC-001'])
    store.setSelectedFilterValues('potentialAmount', ['15k-50k'])
    store.setSelectedFilterValues('daysUntilDue', ['7-or-less', '30-plus'])

    await store.fetchRows(0, 50)

    expect(getEncountersSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        selectedFilters: {
          encounterId: ['ENC-001']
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
                value: toUtcDateStringOffset(8)
              }
            ],
            [
              {
                field: 'appeal_deadline_computed',
                operator: 'gte',
                value: toUtcDateStringOffset(30)
              }
            ]
          ]
        ]
      })
    )
  })

  it('translates denied-services-count selections into grouped filters', async () => {
    const environment = testContext.createEnvironment()
    const getEncountersSpy = environment.spies.encounterV2RestService
      .spyFor('getEncounters')
      .mockResolvedValue(createEncountersResponse({ data: [], total: 0 }))

    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowEncountersV2Store(rootStore)

    store.setSelectedFilterValues('encounterId', ['ENC-001'])
    store.setSelectedFilterValues('deniedServicesCount', [
      '4-to-7',
      '8-or-more'
    ])

    await store.fetchRows(0, 50)

    expect(getEncountersSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        selectedFilters: {
          encounterId: ['ENC-001']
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
    const getEncountersSpy = environment.spies.encounterV2RestService
      .spyFor('getEncounters')
      .mockResolvedValue(createEncountersResponse({ data: [], total: 0 }))

    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowEncountersV2Store(rootStore)

    store.setSelectedFilterValues('encounterId', ['ENC-001'])
    store.setSelectedFilterValues('servicesCount', ['4-to-7', '8-or-more'])

    await store.fetchRows(0, 50)

    expect(getEncountersSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        selectedFilters: {
          encounterId: ['ENC-001']
        },
        filterGroups: [
          [
            [
              {
                field: 'service_count',
                operator: 'gte',
                value: '4'
              },
              {
                field: 'service_count',
                operator: 'lt',
                value: '8'
              }
            ],
            [
              {
                field: 'service_count',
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
    const getEncountersSpy = environment.spies.encounterV2RestService
      .spyFor('getEncounters')
      .mockResolvedValue(
        createEncountersResponse({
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
    const store = new ClaimFlowEncountersV2Store(rootStore)

    const payerFilterConfig = store.filterConfigs.find(
      config => config.filterKey === 'payerName'
    )

    if (!payerFilterConfig?.fetchOptions) {
      throw new Error('Expected payerName filter with fetchOptions')
    }

    const options = await payerFilterConfig.fetchOptions('')

    expect(getEncountersSpy).toHaveBeenCalledWith(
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

  it('extracts distinct patient ID options', async () => {
    const environment = testContext.createEnvironment()
    const getEncountersSpy = environment.spies.encounterV2RestService
      .spyFor('getEncounters')
      .mockResolvedValue(
        createEncountersResponse({
          data: [],
          total: 2,
          distinctData: [
            { 'patient.id': 'PAT-002' },
            { 'patient.id': 'PAT-001' },
            { 'patient.id': 'PAT-001' }
          ]
        })
      )

    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowEncountersV2Store(rootStore)

    const patientIdFilterConfig = store.filterConfigs.find(
      config => config.filterKey === 'patientId'
    )

    if (!patientIdFilterConfig?.fetchOptions) {
      throw new Error('Expected patientId filter with fetchOptions')
    }

    const options = await patientIdFilterConfig.fetchOptions('')

    expect(getEncountersSpy).toHaveBeenCalledWith(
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

  it('extracts distinct denial code options', async () => {
    const environment = testContext.createEnvironment()
    const getEncountersSpy = environment.spies.encounterV2RestService
      .spyFor('getEncounters')
      .mockResolvedValue(
        createEncountersResponse({
          data: [],
          total: 2,
          distinctData: [
            { 'denial_code_items.code': 'CO-45' },
            { 'denial_code_items.code': 'PR-1' },
            { 'denial_code_items.code': 'CO-45' }
          ]
        })
      )

    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowEncountersV2Store(rootStore)

    const denialCodesFilterConfig = store.filterConfigs.find(
      config => config.filterKey === 'denialCodes'
    )

    if (!denialCodesFilterConfig?.fetchOptions) {
      throw new Error('Expected denialCodes filter with fetchOptions')
    }

    const options = await denialCodesFilterConfig.fetchOptions('')

    expect(getEncountersSpy).toHaveBeenCalledWith(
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
        { label: 'CO-45', value: 'CO-45' },
        { label: 'PR-1', value: 'PR-1' }
      ],
      hasMore: false,
      totalCount: 2
    })
  })

  it('extracts distinct patient name options', async () => {
    const environment = testContext.createEnvironment()
    const getEncountersSpy = environment.spies.encounterV2RestService
      .spyFor('getEncounters')
      .mockResolvedValue(
        createEncountersResponse({
          data: [],
          total: 2,
          distinctData: [
            { patient_name_full: 'Doe, Jane' },
            { patient_name_full: 'Anderson, Mary Ann' },
            { patient_name_full: 'Doe, Jane' }
          ]
        })
      )

    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowEncountersV2Store(rootStore)

    const patientNameFilterConfig = store.filterConfigs.find(
      config => config.filterKey === 'patientName'
    )

    if (!patientNameFilterConfig?.fetchOptions) {
      throw new Error('Expected patientName filter with fetchOptions')
    }

    const options = await patientNameFilterConfig.fetchOptions('')

    expect(getEncountersSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        startRow: 0,
        pageSize: 100,
        selectedFilters: {},
        distinctFields: ['patient_name_full']
      })
    )

    expect(options).toEqual({
      items: [
        { label: 'Anderson, Mary Ann', value: 'Anderson, Mary Ann' },
        { label: 'Doe, Jane', value: 'Doe, Jane' }
      ],
      hasMore: false,
      totalCount: 2
    })
  })

  it('passes search term as advanced contains filter when fetching distinct options', async () => {
    const environment = testContext.createEnvironment()
    const getEncountersSpy = environment.spies.encounterV2RestService
      .spyFor('getEncounters')
      .mockResolvedValue(createEncountersResponse({ data: [], total: 0 }))

    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowEncountersV2Store(rootStore)

    const payerFilterConfig = store.filterConfigs.find(
      config => config.filterKey === 'payerName'
    )

    if (!payerFilterConfig?.fetchOptions) {
      throw new Error('Expected payerName filter with fetchOptions')
    }

    await payerFilterConfig.fetchOptions('aet')

    expect(getEncountersSpy).toHaveBeenCalledWith(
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

  it('maps URL persistence keys into selected filters and sort model', () => {
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowEncountersV2Store(rootStore)
    const thisMonthRange = getThisMonthRange()

    store.applyUrlState(
      {
        encounterIds: ['ENC-001'],
        denialCodes: ['CO-45'],
        patientNames: ['Doe, Jane'],
        patientIds: ['PAT-001'],
        dateOfServices: toDateRangeFilterValues(thisMonthRange),
        lastUpdatedDates: toDateRangeFilterValues(thisMonthRange),
        payerNames: ['Aetna'],
        appealStatuses: ['approved'],
        potentialRevenueRanges: ['15k-50k'],
        daysUntilDueRanges: ['7-or-less', '30-plus'],
        deniedServicesCountRanges: ['4-to-7'],
        servicesCountRanges: ['8-or-more'],
        sort: 'potentialAmount',
        sortOrder: 'desc'
      },
      vi.fn()
    )

    expect(store.sortModel).toEqual({
      colId: 'potentialAmount',
      sort: 'desc'
    })

    expect(store.selectedFilters).toEqual({
      encounterId: ['ENC-001'],
      denialCodes: ['CO-45'],
      patientName: ['Doe, Jane'],
      patientId: ['PAT-001'],
      dateOfService: toDateRangeFilterValues(thisMonthRange),
      lastUpdated: toDateRangeFilterValues(thisMonthRange),
      payerName: ['Aetna'],
      status: ['approved'],
      potentialAmount: ['15k-50k'],
      daysUntilDue: ['7-or-less', '30-plus'],
      deniedServicesCount: ['4-to-7'],
      servicesCount: ['8-or-more']
    })

    expect(store.getSelectedDateRangeId('dateOfService')).toBe('this-month')
    expect(store.getSelectedDateRangeId('lastUpdated')).toBe('this-month')
  })
})
