import { beforeEach, describe, expect, it } from 'vitest'
import type { EmailDigestDomain } from '@/library-common-resources/validators/domains/EmailDigest'
import { createTestContext } from '@/src/test/createTestContext'
import { EmailDigestReportsStore } from './EmailDigestReportsStore'

function createReport(
  id: string,
  schedulerId: string
): EmailDigestDomain.EmailDigestReports {
  return {
    id,
    scheduler_id: schedulerId,
    title: 'Seeded report',
    access_token: `${id}-token`,
    recipients_sent_to: ['user@example.com'],
    email_sent_at: '2026-03-27T07:30:10.587Z'
  } as unknown as EmailDigestDomain.EmailDigestReports
}

function createReportsResponse({
  schedulerId,
  page,
  rowsCount,
  total,
  pageSize,
  hasMore,
  filtering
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
}): EmailDigestDomain.EmailDigestReportsGetResponse {
  const data = Array.from({ length: rowsCount }, (_, index) =>
    createReport(`${schedulerId}-page-${page}-row-${index}`, schedulerId)
  )

  return {
    data,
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
      sort: [],
      filter: []
    }
  }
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
      Number((params as URLSearchParams).get('page'))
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
      Number((params as URLSearchParams).get('page'))
    )
    expect(pagesRequested).toEqual([3, 4, 5, 6, 7])
  })
})
