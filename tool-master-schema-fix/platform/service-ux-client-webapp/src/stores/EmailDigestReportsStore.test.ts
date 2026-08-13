import { beforeEach, describe, expect, it } from 'vitest'
import { EmailDigestDomain } from '@/library-common-resources/validators/domains/EmailDigest'
import { EmailDigestReportEntity } from '@/src/entities/EmailDigestReportEntity'
import { createTestContext } from '@/src/test/createTestContext'
import { EmailDigestReportsStore } from './EmailDigestReportsStore'

function createReport(
  id: string,
  schedulerId: string
): EmailDigestDomain.EmailDigestReports {
  return EmailDigestDomain.validators.EmailDigestReportsSchema.parse({
    id,
    scheduler_id: schedulerId,
    description: 'Seeded report',
    access_token: `${id}-token`,
    generated_at: '2026-03-27T07:30:10.587Z',
    image_size: 1000,
    image_width: 800,
    image_height: 600,
    recipients_sent_to: ['user@example.com'],
    report_results: {
      date_sent: '2026-03-27T07:30:10.587Z'
    }
  })
}

function createReportsResponse({
  schedulerId,
  page,
  rowsCount,
  total,
  pageSize,
  hasMore,
  filtering,
  distinctData,
  sort
}: {
  schedulerId: string
  page: number
  rowsCount: number
  total: number
  pageSize: number
  hasMore: boolean
  filtering?: {
    totalItemsOnPage: number
    validItems: number
    filteredOut: number
  }
  distinctData?: Array<Record<string, unknown>>
  sort?: Array<[string, 'asc' | 'desc']>
}): EmailDigestDomain.EmailDigestReportsGetResponse {
  const data = Array.from({ length: rowsCount }, (_, index) =>
    createReport(`${schedulerId}-page-${page}-row-${index}`, schedulerId)
  )

  return {
    data,
    distinctData,
    metadata: {
      pagination: {
        type: 'offset',
        page,
        size: rowsCount,
        total,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
        hasMore,
        filtering
      },
      sort: sort ?? [],
      filter: []
    }
  }
}

function getSerializedFilters(queryParams: URLSearchParams): string[] {
  return Array.from(queryParams.entries())
    .filter(([key]) => key.startsWith('filter['))
    .map(([, value]) => value)
}

describe('EmailDigestReportsStore.fetchRows sparse pagination compaction', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll()
  })

  it('compacts leading empty pages after exhaustion', async () => {
    const schedulerId = '96c8f741-f261-4ca8-9f1e-e5b4f8371f56'
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const store = new EmailDigestReportsStore(rootStore, schedulerId)

    const getReportsSpy =
      environment.spies.emailDigestRestService.spyFor('getReports')

    getReportsSpy
      .mockResolvedValueOnce(
        createReportsResponse({
          schedulerId,
          page: 1,
          rowsCount: 0,
          total: 180,
          pageSize: 50,
          hasMore: true,
          filtering: {
            totalItemsOnPage: 50,
            validItems: 0,
            filteredOut: 50
          }
        })
      )
      .mockResolvedValueOnce(
        createReportsResponse({
          schedulerId,
          page: 2,
          rowsCount: 0,
          total: 180,
          pageSize: 50,
          hasMore: true,
          filtering: {
            totalItemsOnPage: 50,
            validItems: 0,
            filteredOut: 50
          }
        })
      )
      .mockResolvedValueOnce(
        createReportsResponse({
          schedulerId,
          page: 3,
          rowsCount: 24,
          total: 180,
          pageSize: 50,
          hasMore: true,
          filtering: {
            totalItemsOnPage: 50,
            validItems: 24,
            filteredOut: 26
          }
        })
      )
      .mockResolvedValueOnce(
        createReportsResponse({
          schedulerId,
          page: 4,
          rowsCount: 0,
          total: 180,
          pageSize: 50,
          hasMore: false,
          filtering: {
            totalItemsOnPage: 30,
            validItems: 0,
            filteredOut: 30
          }
        })
      )

    const result = await store.fetchRows(0, 50)

    expect(result.rows).toHaveLength(24)
    expect(result.totalRows).toBe(24)

    const pagesRequested = getReportsSpy.mock.calls.map(([params]) =>
      Number(params?.get('page'))
    )
    expect(pagesRequested).toEqual([1, 2, 3, 4])
  })

  it('compacts sparse middle-gap pages after exhaustion', async () => {
    const schedulerId = '2f2d3f94-c8eb-47c8-9e3b-a6fdd5d871c1'
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const store = new EmailDigestReportsStore(rootStore, schedulerId)

    const getReportsSpy =
      environment.spies.emailDigestRestService.spyFor('getReports')

    getReportsSpy
      .mockResolvedValueOnce(
        createReportsResponse({
          schedulerId,
          page: 3,
          rowsCount: 0,
          total: 340,
          pageSize: 50,
          hasMore: true,
          filtering: {
            totalItemsOnPage: 50,
            validItems: 0,
            filteredOut: 50
          }
        })
      )
      .mockResolvedValueOnce(
        createReportsResponse({
          schedulerId,
          page: 4,
          rowsCount: 0,
          total: 340,
          pageSize: 50,
          hasMore: true,
          filtering: {
            totalItemsOnPage: 50,
            validItems: 0,
            filteredOut: 50
          }
        })
      )
      .mockResolvedValueOnce(
        createReportsResponse({
          schedulerId,
          page: 5,
          rowsCount: 0,
          total: 340,
          pageSize: 50,
          hasMore: true,
          filtering: {
            totalItemsOnPage: 50,
            validItems: 0,
            filteredOut: 50
          }
        })
      )
      .mockResolvedValueOnce(
        createReportsResponse({
          schedulerId,
          page: 6,
          rowsCount: 24,
          total: 340,
          pageSize: 50,
          hasMore: true,
          filtering: {
            totalItemsOnPage: 50,
            validItems: 24,
            filteredOut: 26
          }
        })
      )
      .mockResolvedValueOnce(
        createReportsResponse({
          schedulerId,
          page: 7,
          rowsCount: 0,
          total: 340,
          pageSize: 50,
          hasMore: false,
          filtering: {
            totalItemsOnPage: 40,
            validItems: 0,
            filteredOut: 40
          }
        })
      )

    const result = await store.fetchRows(100, 50)

    expect(result.rows).toHaveLength(24)
    expect(result.totalRows).toBe(124)

    const pagesRequested = getReportsSpy.mock.calls.map(([params]) =>
      Number(params?.get('page'))
    )
    expect(pagesRequested).toEqual([3, 4, 5, 6, 7])
  })

  it('serializes status and send date filters into list params', async () => {
    const schedulerId = '8db937d7-2d91-4cbe-b78f-c056718cdf44'
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const store = new EmailDigestReportsStore(rootStore, schedulerId)

    const getReportsSpy =
      environment.spies.emailDigestRestService.spyFor('getReports')

    getReportsSpy.mockResolvedValueOnce(
      createReportsResponse({
        schedulerId,
        page: 1,
        rowsCount: 1,
        total: 1,
        pageSize: 50,
        hasMore: false
      })
    )

    store.setSelectedFilterValues('status', ['success'])
    store.setSelectedFilterValues('emailSentAt', [
      'gte:2026-03-20',
      'lt:2026-03-24'
    ])

    await store.fetchRows(0, 50)

    expect(getReportsSpy).toHaveBeenCalledTimes(1)

    const [params] = getReportsSpy.mock.calls[0]
    const queryParams = new URLSearchParams(params)
    const filters = getSerializedFilters(queryParams)

    expect(filters).toContain('report_results.status:eq:success')
    expect(filters).toContain('report_results.date_sent:gte:2026-03-20')
    expect(filters).toContain('report_results.date_sent:lt:2026-03-24')
    expect(filters).toContain(`scheduler_id:eq:${schedulerId}`)
  })

  it('fetches recipient options from distinctData and flattens array-backed values', async () => {
    const schedulerId = 'd7ed9911-a34a-48f9-aece-1f7c40c465fd'
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const store = new EmailDigestReportsStore(rootStore, schedulerId)

    const getReportsSpy = environment.spies.emailDigestRestService
      .spyFor('getReports')
      .mockResolvedValue(
        createReportsResponse({
          schedulerId,
          page: 1,
          rowsCount: 0,
          total: 3,
          pageSize: 100,
          hasMore: false,
          distinctData: [
            {
              recipients_sent_to: ['carol@example.com', 'alice@example.com']
            },
            { recipients_sent_to: 'bob@example.com' },
            { recipients_sent_to: ['alice@example.com'] }
          ],
          sort: [['recipients_sent_to', 'asc']]
        })
      )

    const recipientsFilterConfig = store.filterConfigs.find(
      config => config.filterKey === 'recipientsSentTo'
    )

    if (!recipientsFilterConfig?.fetchOptions) {
      throw new Error('Expected recipients filter with fetchOptions')
    }

    const options = await recipientsFilterConfig.fetchOptions('')

    expect(getReportsSpy).toHaveBeenCalledTimes(1)

    const [params] = getReportsSpy.mock.calls[0]
    const queryParams = new URLSearchParams(params)

    expect(queryParams.get('distinctFields')).toBe('recipients_sent_to')
    expect(getSerializedFilters(queryParams)).toContain(
      `scheduler_id:eq:${schedulerId}`
    )
    expect(options).toEqual({
      items: [
        { label: 'alice@example.com', value: 'alice@example.com' },
        { label: 'bob@example.com', value: 'bob@example.com' },
        { label: 'carol@example.com', value: 'carol@example.com' }
      ],
      hasMore: false,
      totalCount: 3
    })
  })

  it('passes search term as contains filter when fetching distinct recipient options', async () => {
    const schedulerId = '2d0aecb7-2d2d-4137-8450-2b26aaad7784'
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const store = new EmailDigestReportsStore(rootStore, schedulerId)

    const getReportsSpy = environment.spies.emailDigestRestService
      .spyFor('getReports')
      .mockResolvedValue(
        createReportsResponse({
          schedulerId,
          page: 1,
          rowsCount: 0,
          total: 0,
          pageSize: 100,
          hasMore: false,
          distinctData: []
        })
      )

    const recipientsFilterConfig = store.filterConfigs.find(
      config => config.filterKey === 'recipientsSentTo'
    )

    if (!recipientsFilterConfig?.fetchOptions) {
      throw new Error('Expected recipients filter with fetchOptions')
    }

    await recipientsFilterConfig.fetchOptions('alice')

    const [params] = getReportsSpy.mock.calls[0]
    const queryParams = new URLSearchParams(params)
    const filters = getSerializedFilters(queryParams)

    expect(queryParams.get('distinctFields')).toBe('recipients_sent_to')
    expect(filters).toContain(`scheduler_id:eq:${schedulerId}`)
    expect(filters).toContain('recipients_sent_to:contains:alice')
  })

  it('serializes recipients filter values into list params', async () => {
    const schedulerId = '50b22b56-fa40-4d4b-91d8-5f717e86141a'
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const store = new EmailDigestReportsStore(rootStore, schedulerId)

    const getReportsSpy = environment.spies.emailDigestRestService
      .spyFor('getReports')
      .mockResolvedValueOnce(
        createReportsResponse({
          schedulerId,
          page: 1,
          rowsCount: 1,
          total: 1,
          pageSize: 50,
          hasMore: false
        })
      )

    store.setSelectedFilterValues('recipientsSentTo', [
      'alice@example.com',
      'bob@example.com'
    ])

    await store.fetchRows(0, 50)

    const [params] = getReportsSpy.mock.calls[0]
    const queryParams = new URLSearchParams(params)
    const filters = getSerializedFilters(queryParams)

    expect(filters).toContain(
      'recipients_sent_to:includes:alice%40example.com,bob%40example.com'
    )
    expect(filters).toContain(`scheduler_id:eq:${schedulerId}`)
  })
})

describe('EmailDigestReportsStore.selection', () => {
  const testContext = createTestContext()
  const SCHEDULER_ID = 'sched-sel-test'

  beforeEach(() => {
    testContext.restoreAll()
  })

  function createEntity(id: string): EmailDigestReportEntity {
    return new EmailDigestReportEntity(createReport(id, SCHEDULER_ID))
  }

  function createStore(): EmailDigestReportsStore {
    const { rootStore } = testContext.createStores()
    return new EmailDigestReportsStore(rootStore, SCHEDULER_ID)
  }

  // Generic selection mechanics are owned and tested by BaseDataGridStore; these
  // cover only the report-specific bulk-export rule and cache-clear integration.

  it('isBulkSelectionOverLimit is true only when selection exceeds the bulk cap', () => {
    const store = createStore()
    store.setSelectedRows(
      Array.from(
        { length: EmailDigestReportsStore.MAX_BULK_SELECTION },
        (_, index) => createEntity(`r-${index + 1}`)
      )
    )
    expect(store.isBulkSelectionOverLimit).toBe(false)

    store.setSelectedRows(
      Array.from(
        { length: EmailDigestReportsStore.MAX_BULK_SELECTION + 1 },
        (_, index) => createEntity(`r-${index + 1}`)
      )
    )
    expect(store.isBulkSelectionOverLimit).toBe(true)
  })

  it('clearPageCache also clears the selection', () => {
    const store = createStore()
    store.setSelectedRows([createEntity('r-1')])
    expect(store.hasSelectedRows).toBe(true)
    store.clearPageCache()
    expect(store.hasSelectedRows).toBe(false)
    expect(store.selectedRowCount).toBe(0)
  })
})
