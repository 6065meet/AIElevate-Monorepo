import type { EmailDigestDomain } from '@/library-common-resources/validators/domains/EmailDigest'
import {
  calculateReportDateParams,
  createSendEmailDigestHandler
} from '@/src/config/cronJobs/sendEmailDigestHandler'
import { createTestEnvironment } from '@/src/environment/createTestEnvironment'

const mockScheduler = {
  id: 'sched-1',
  description: 'Weekly Report',
  email_title: 'Your Weekly Digest',
  recipients: ['alice@example.com', 'bob@example.com'],
  status: 'active',
  frequency: 'weekly',
  start_on: '2025-01-20T09:00:00.000Z',
  report_date_params: {
    report_start_date: '2026-03-01T00:00:00.000Z',
    report_end_date: '2026-03-07T23:59:59.000Z',
    comparison_start_date: '2026-02-22T00:00:00.000Z',
    comparison_end_date: '2026-02-28T23:59:59.000Z'
  },
  organization_ids: ['org-1', 'org-2'],
  recipients_count: 2,
  next_send_date: '2026-03-23T09:00:00.000Z'
} satisfies EmailDigestDomain.EmailDigestSchedulers

describe('calculateReportDateParams', () => {
  it('daily: uses prior-day report window and previous-day comparison window', () => {
    const result = calculateReportDateParams({
      scheduler: {
        frequency: 'daily',
        start_on: '2026-03-12T19:45:00.000Z'
      },
      nextSendDate: '2026-03-13T19:45:00.000Z',
      previousDateSent: '2026-03-12T19:45:13.415Z'
    })

    expect(result).toMatchObject({
      report_start_date: '2026-03-12T00:00:00Z',
      report_end_date: '2026-03-12T23:59:59Z',
      comparison_start_date: '2026-03-11T00:00:00Z',
      comparison_end_date: '2026-03-11T23:59:59Z'
    })
  })

  it('daily: remains single-day even when previousDateSent is more than one day earlier', () => {
    const result = calculateReportDateParams({
      scheduler: {
        frequency: 'daily',
        start_on: '2026-03-10T19:45:00.000Z'
      },
      nextSendDate: '2026-03-13T19:45:00.000Z',
      previousDateSent: '2026-03-10T19:45:13.415Z'
    })

    expect(result).toMatchObject({
      report_start_date: '2026-03-12T00:00:00Z',
      report_end_date: '2026-03-12T23:59:59Z',
      comparison_start_date: '2026-03-11T00:00:00Z',
      comparison_end_date: '2026-03-11T23:59:59Z'
    })
  })

  it('weekly: computes 7-day report window and previous 7-day comparison window', () => {
    const result = calculateReportDateParams({
      scheduler: {
        frequency: 'weekly',
        start_on: '2026-03-01T19:45:00.000Z'
      },
      nextSendDate: '2026-03-16T19:45:00.000Z',
      previousDateSent: '2026-03-09T19:45:13.415Z'
    })

    expect(result).toMatchObject({
      report_start_date: '2026-03-09T00:00:00Z',
      report_end_date: '2026-03-15T23:59:59Z',
      comparison_start_date: '2026-03-02T00:00:00Z',
      comparison_end_date: '2026-03-08T23:59:59Z'
    })
  })

  it('uses frequency fallback when previousDateSent is missing', () => {
    const result = calculateReportDateParams({
      scheduler: {
        frequency: 'weekly',
        start_on: '2026-03-01T19:45:00.000Z'
      },
      nextSendDate: '2026-03-16T19:45:00.000Z'
    })

    expect(result.report_start_date).toBe('2026-03-09T00:00:00Z')
    expect(result.comparison_start_date).toBe('2026-03-02T00:00:00Z')
    expect(result.comparison_end_date).toBe('2026-03-08T23:59:59Z')
  })

  it('uses scheduler cadence when historical window conflicts with scheduler frequency', () => {
    const result = calculateReportDateParams({
      scheduler: {
        frequency: 'daily',
        start_on: '2026-03-03T10:00:00.000Z'
      },
      previousReportDateParams: {
        report_start_date: '2026-03-03T10:00:00.000Z',
        report_end_date: '2026-03-09T22:30:00.000Z'
      },
      nextSendDate: '2026-03-16T19:45:00.000Z',
      previousDateSent: '2026-03-15T19:45:13.415Z'
    })

    expect(result).toMatchObject({
      report_start_date: '2026-03-15T00:00:00Z',
      report_end_date: '2026-03-15T23:59:59Z',
      comparison_start_date: '2026-03-14T00:00:00Z',
      comparison_end_date: '2026-03-14T23:59:59Z'
    })
  })

  it('weekly: ignores stale 30-day historical params when no previous send exists', () => {
    const result = calculateReportDateParams({
      scheduler: {
        frequency: 'weekly',
        start_on: '2026-02-25T00:00:00.000Z'
      },
      previousReportDateParams: {
        report_start_date: '2026-02-25T00:00:00.000Z',
        report_end_date: '2026-03-26T23:59:59.000Z'
      },
      nextSendDate: '2026-03-26T21:00:00.000Z'
    })

    expect(result).toMatchObject({
      report_start_date: '2026-03-19T00:00:00Z',
      report_end_date: '2026-03-25T23:59:59Z',
      comparison_start_date: '2026-03-12T00:00:00Z',
      comparison_end_date: '2026-03-18T23:59:59Z'
    })
  })

  it('monthly: uses calendar month boundary from start_on day instead of fixed 30 days', () => {
    const result = calculateReportDateParams({
      scheduler: {
        frequency: 'monthly',
        start_on: '2026-04-03T10:00:00.000Z'
      },
      nextSendDate: '2026-05-03T10:00:00.000Z'
    })

    expect(result).toMatchObject({
      report_start_date: '2026-04-03T00:00:00Z',
      report_end_date: '2026-05-02T23:59:59Z',
      comparison_start_date: '2026-03-04T00:00:00Z',
      comparison_end_date: '2026-04-02T23:59:59Z'
    })
  })

  it('weekly: uses cadence window even when start_on is later than fallback start', () => {
    const result = calculateReportDateParams({
      scheduler: {
        frequency: 'weekly',
        start_on: '2026-03-14T09:00:00.000Z'
      },
      nextSendDate: '2026-03-16T09:00:00.000Z'
    })

    expect(result).toMatchObject({
      report_start_date: '2026-03-09T00:00:00Z',
      report_end_date: '2026-03-15T23:59:59Z',
      comparison_start_date: '2026-03-02T00:00:00Z',
      comparison_end_date: '2026-03-08T23:59:59Z'
    })
  })
})

describe('createSendEmailDigestHandler', () => {
  const testEnvironment = createTestEnvironment()

  beforeEach(() => {
    testEnvironment.mockClear()
    vi.clearAllMocks()
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-03-23T10:00:00.000Z'))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('processes due schedulers and writes scheduler and report results', async () => {
    testEnvironment.spies.dataService
      .spyFor('searchRawDocuments')
      .mockResolvedValueOnce({
        hits: {
          total: { value: 1, relation: 'eq' },
          hits: [
            {
              _index: testEnvironment.appConfigEntity.getEsIndex(
                'email_digest_schedulers'
              ),
              _id: mockScheduler.id,
              _score: null,
              _source: mockScheduler,
              sort: [mockScheduler.next_send_date, mockScheduler.id]
            }
          ]
        }
      })

    testEnvironment.spies.emailDigestExecutionService
      .spyFor('executeBySchedulerId')
      .mockResolvedValue({
        reportId: 'report-1',
        deliveryStatus: 'success',
        successfulRecipients: ['alice@example.com'],
        failedRecipients: []
      })

    testEnvironment.spies.dataService.spyFor('getDocument').mockResolvedValue({
      properties: {
        id: 'report-1',
        scheduler_id: mockScheduler.id,
        report_results: null
      }
    })

    testEnvironment.spies.dataService
      .spyFor('createOrUpdateDocument')
      .mockResolvedValue({ message: 'updated' })

    const handler = createSendEmailDigestHandler(testEnvironment)

    await handler()

    expect(
      testEnvironment.spies.dataService.spyFor('searchRawDocuments')
    ).toHaveBeenCalledWith(
      testEnvironment.appConfigEntity.getEsIndex('email_digest_schedulers'),
      expect.objectContaining({
        size: 100,
        sort: [{ next_send_date: 'asc' }, { id: 'asc' }]
      })
    )
    expect(
      testEnvironment.spies.emailDigestExecutionService.spyFor(
        'executeBySchedulerId'
      )
    ).toHaveBeenCalledWith(mockScheduler.id)
    expect(
      testEnvironment.spies.dataService.spyFor('createOrUpdateDocument')
    ).toHaveBeenCalledWith(
      testEnvironment.appConfigEntity.getEsIndex('email_digest_schedulers'),
      mockScheduler.id,
      expect.objectContaining({
        id: mockScheduler.id,
        last_report_results: expect.objectContaining({
          report_id: 'report-1',
          status: 'success',
          successful_email: ['alice@example.com'],
          failed_email: []
        })
      })
    )
    expect(
      testEnvironment.spies.dataService.spyFor('createOrUpdateDocument')
    ).toHaveBeenCalledWith(
      testEnvironment.appConfigEntity.getEsIndex('email_digest_reports'),
      'report-1',
      expect.objectContaining({
        id: 'report-1',
        report_results: expect.objectContaining({
          report_id: 'report-1',
          status: 'success'
        })
      })
    )
  })

  it('continues processing remaining schedulers when one scheduler fails', async () => {
    const secondScheduler = {
      ...mockScheduler,
      id: 'sched-2',
      description: 'Second Weekly Report'
    }

    testEnvironment.spies.dataService
      .spyFor('searchRawDocuments')
      .mockResolvedValueOnce({
        hits: {
          total: { value: 2, relation: 'eq' },
          hits: [
            {
              _index: testEnvironment.appConfigEntity.getEsIndex(
                'email_digest_schedulers'
              ),
              _id: mockScheduler.id,
              _score: null,
              _source: mockScheduler,
              sort: [mockScheduler.next_send_date, mockScheduler.id]
            },
            {
              _index: testEnvironment.appConfigEntity.getEsIndex(
                'email_digest_schedulers'
              ),
              _id: secondScheduler.id,
              _score: null,
              _source: secondScheduler,
              sort: [secondScheduler.next_send_date, secondScheduler.id]
            }
          ]
        }
      })

    testEnvironment.spies.emailDigestExecutionService
      .spyFor('executeBySchedulerId')
      .mockRejectedValueOnce(new Error('delivery failed'))
      .mockResolvedValueOnce({
        reportId: 'report-2',
        deliveryStatus: 'partial_success',
        successfulRecipients: ['bob@example.com'],
        failedRecipients: ['carol@example.com']
      })

    testEnvironment.spies.dataService.spyFor('getDocument').mockResolvedValue({
      properties: {
        id: 'report-2',
        scheduler_id: secondScheduler.id
      }
    })

    testEnvironment.spies.dataService
      .spyFor('createOrUpdateDocument')
      .mockResolvedValue({ message: 'updated' })

    const handler = createSendEmailDigestHandler(testEnvironment)

    await handler()

    expect(
      testEnvironment.spies.emailDigestExecutionService.spyFor(
        'executeBySchedulerId'
      )
    ).toHaveBeenCalledTimes(2)
    expect(
      testEnvironment.spies.dataService.spyFor('createOrUpdateDocument')
    ).toHaveBeenCalledWith(
      testEnvironment.appConfigEntity.getEsIndex('email_digest_schedulers'),
      secondScheduler.id,
      expect.objectContaining({
        last_report_results: expect.objectContaining({
          report_id: 'report-2',
          status: 'partial_success'
        })
      })
    )
    expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Send email digest sweep: failed for scheduler',
        metadata: expect.objectContaining({
          schedulerId: mockScheduler.id
        })
      })
    )
  })
})
