import { InternalServerError } from '@/library-common-resources/errors/exceptions'
import type { EmailDigestDomain } from '@/library-common-resources/validators/domains/EmailDigest'
import { createTestEnvironment } from '@/src/environment/createTestEnvironment'
import { EmailDigestExecutionService } from '@/src/services/EmailDigestExecutionService'

const mockScheduler = {
  id: 'sched-1',
  title: 'Weekly Report',
  email_subject: 'Your Weekly Digest',
  recipients: ['alice@example.com', 'bob@example.com'],
  status: 'active',
  crontab: '0 9 * * 1',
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

const mockSchedulerDoc = {
  properties: mockScheduler
}

const mockImageResult = {
  imagePath: 'report-images/report-abc.png',
  imageSize: 204800,
  imageWidth: 1280,
  imageHeight: 2200
} satisfies EmailDigestDomain.EmailDigestImageGenerateResult

describe('EmailDigestExecutionService', () => {
  const testEnvironment = createTestEnvironment()
  let service: EmailDigestExecutionService

  beforeEach(() => {
    testEnvironment.mockClear()
    jest.clearAllMocks()

    testEnvironment.spies.dataService
      .spyFor('getDocument')
      .mockImplementation(async (index: string, docId: string) => {
        if (index === 'email_digest_schedulers') {
          return mockSchedulerDoc
        }

        return mockSchedulerDoc
      })

    testEnvironment.spies.dataService
      .spyFor('searchRawDocuments')
      .mockImplementation(async (index: string, query: any) => {
        if (index === 'organizations') {
          const orgIds = query.query?.ids?.values || []
          return {
            hits: {
              total: { value: orgIds.length, relation: 'eq' },
              hits: orgIds.map((id: string) => ({
                _id: id,
                _index: 'organizations',
                _score: null,
                _source: {
                  id,
                  properties: {
                    id,
                    name: `Organization ${id}`,
                    description: '',
                    connection_id: 'connection-id',
                    ehr_vendor_id: 'ehr-vendor-id',
                    administrators: ['admin-id'],
                    created_at: '2026-01-01T00:00:00.000Z',
                    updated_at: '2026-01-01T00:00:00.000Z',
                    status: 'healthy',
                    notes: false
                  }
                }
              }))
            }
          }
        }

        return { hits: { total: { value: 0, relation: 'eq' }, hits: [] } }
      })

    testEnvironment.spies.dataService
      .spyFor('createOrUpdateDocument')
      .mockResolvedValue({ message: 'created' })

    testEnvironment.spies.emailDigestImageService
      .spyFor('generateReportImage')
      .mockResolvedValue(mockImageResult)

    testEnvironment.spies.fetchClient
      .spyFor('post')
      .mockImplementation(async (url: string) => {
        if (url.includes('/email-digest/email-reports/send')) {
          return {
            data: {
              successfulRecipients: ['alice@example.com', 'bob@example.com'],
              failedRecipients: []
            },
            status: 200,
            statusText: 'OK',
            headers: {},
            config: {}
          }
        }

        return {
          data: { source: url },
          status: 200,
          statusText: 'OK',
          headers: {},
          config: {}
        }
      })

    service = new EmailDigestExecutionService(testEnvironment)
  })

  describe('executeBySchedulerId', () => {
    it('success: creates report stub with access_token BEFORE capturing screenshot', async () => {
      await service.executeBySchedulerId('sched-1')

      const createCalls = testEnvironment.spies.dataService.spyFor(
        'createOrUpdateDocument'
      ).mock.calls

      // First call creates the report stub with placeholder image metadata;
      // the screenshot call later overwrites with final values.
      const stubCall = createCalls[0]
      expect(stubCall[0]).toBe('email_digest_reports')
      expect(stubCall[2]).toMatchObject({
        scheduler_id: 'sched-1',
        title: 'Weekly Report',
        recipients_sent_to: [],
        organization_ids: ['org-1', 'org-2'],
        organization_names: ['Organization org-1', 'Organization org-2'],
        report_date_params: {
          report_start_date: '2026-03-01T00:00:00.000Z',
          report_end_date: '2026-03-07T23:59:59.000Z',
          comparison_start_date: '2026-02-22T00:00:00.000Z',
          comparison_end_date: '2026-02-28T23:59:59.000Z'
        }
      })
      expect(stubCall[2].access_token).toBeDefined()
      expect(stubCall[2].access_token.length).toBeGreaterThan(0)
      expect(stubCall[2].report_data).toMatchObject({
        user_activity: expect.any(Object),
        top_new_denial_claims: expect.any(Object),
        last_period_at_a_glance: expect.any(Object),
        key_updates_top_claims_resolved: expect.any(Object),
        key_updates_top_denial_insights: expect.any(Object),
        key_updates_policies_changes: expect.any(Object)
      })
      expect(stubCall[2].image_path).toBe('')
      expect(stubCall[2].image_size).toBe(0)
      expect(stubCall[2].image_width).toBe(1280)
      expect(stubCall[2].image_height).toBe(0)

      // Stub is created BEFORE generateReportImage is called
      const imageCallOrder =
        testEnvironment.spies.emailDigestImageService.spyFor(
          'generateReportImage'
        ).mock.invocationCallOrder[0]
      const stubCallOrder = testEnvironment.spies.dataService.spyFor(
        'createOrUpdateDocument'
      ).mock.invocationCallOrder[0]
      expect(stubCallOrder).toBeLessThan(imageCallOrder)
    })

    it('success: second call updates report with image fields', async () => {
      await service.executeBySchedulerId('sched-1')

      const createCalls = testEnvironment.spies.dataService.spyFor(
        'createOrUpdateDocument'
      ).mock.calls

      const imageUpdateCall = createCalls[1]
      expect(imageUpdateCall[0]).toBe('email_digest_reports')
      expect(imageUpdateCall[2]).toMatchObject({
        scheduler_id: 'sched-1',
        image_path: 'report-images/report-abc.png',
        image_size: 204800,
        image_width: 1280,
        image_height: 2200
      })
    })

    it('success: final call updates report with sent recipients and email_sent_at', async () => {
      await service.executeBySchedulerId('sched-1')

      const createCalls = testEnvironment.spies.dataService.spyFor(
        'createOrUpdateDocument'
      ).mock.calls

      const finalReportCall = createCalls[2]
      expect(finalReportCall[0]).toBe('email_digest_reports')
      expect(finalReportCall[2]).toMatchObject({
        recipients_sent_to: ['alice@example.com', 'bob@example.com'],
        email_sent_at: expect.any(String)
      })
    })

    it('success: returns delivery result with status "success" and reportId', async () => {
      const result: EmailDigestDomain.EmailDigestExecutionResult =
        await service.executeBySchedulerId('sched-1')

      expect(result.deliveryStatus).toBe('success')
      expect(result.reportId).toBeDefined()
      expect(result.successfulRecipients).toEqual([
        'alice@example.com',
        'bob@example.com'
      ])
      expect(result.failedRecipients).toEqual([])
    })

    it('failure: all recipients fail — returns deliveryStatus "failure"', async () => {
      testEnvironment.spies.fetchClient
        .spyFor('post')
        .mockImplementation(async (url: string) => {
          if (url.includes('/email-digest/email-reports/send')) {
            throw new InternalServerError('Email endpoint failed')
          }

          return {
            data: { source: url },
            status: 200,
            statusText: 'OK',
            headers: {},
            config: {}
          }
        })

      const result = await service.executeBySchedulerId('sched-1')

      expect(result.deliveryStatus).toBe('failure')
      expect(result.failedRecipients).toContain('alice@example.com')
      expect(result.failedRecipients).toContain('bob@example.com')
      expect(result.successfulRecipients).toEqual([])
    })

    it('partial_success: some recipients fail — returns deliveryStatus "partial_success"', async () => {
      testEnvironment.spies.fetchClient
        .spyFor('post')
        .mockImplementation(async (url: string) => {
          if (url.includes('/email-digest/email-reports/send')) {
            return {
              data: {
                successfulRecipients: ['alice@example.com'],
                failedRecipients: ['bob@example.com']
              },
              status: 200,
              statusText: 'OK',
              headers: {},
              config: {}
            }
          }

          return {
            data: { source: url },
            status: 200,
            statusText: 'OK',
            headers: {},
            config: {}
          }
        })

      const result = await service.executeBySchedulerId('sched-1')

      expect(result.deliveryStatus).toBe('partial_success')
      expect(result.successfulRecipients).toEqual(['alice@example.com'])
      expect(result.failedRecipients).toEqual(['bob@example.com'])

      // Final report should capture only success recipients
      const createCalls = testEnvironment.spies.dataService.spyFor(
        'createOrUpdateDocument'
      ).mock.calls
      expect(createCalls[2][2].recipients_sent_to).toEqual([
        'alice@example.com'
      ])
    })

    it('calls generateReportImage with correct reportId and token', async () => {
      await service.executeBySchedulerId('sched-1')

      expect(
        testEnvironment.spies.emailDigestImageService.spyFor(
          'generateReportImage'
        )
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          reportId: expect.any(String),
          token: expect.any(String)
        })
      )
    })

    it('calls all widget endpoints using report_date_params + organization_ids payload', async () => {
      await service.executeBySchedulerId('sched-1')

      const postCalls =
        testEnvironment.spies.fetchClient.spyFor('post').mock.calls

      expect(postCalls).toHaveLength(7)

      const requestedUrls = postCalls.map(call => String(call[0]))
      expect(requestedUrls).toEqual(
        expect.arrayContaining([
          'http://localhost:3000/email-digest/widgets/user-activity',
          'http://localhost:3000/email-digest/widgets/top-new-denial-claims',
          'http://localhost:3000/email-digest/widgets/last-period-at-a-glance',
          'http://localhost:3000/email-digest/widgets/key-updates-top-claims-resolved',
          'http://localhost:3000/email-digest/widgets/key-updates-top-denial-insights',
          'http://localhost:3000/email-digest/widgets/key-updates-policies-changes'
        ])
      )

      const userActivityCall = postCalls.find(call =>
        String(call[0]).includes('user-activity')
      )
      expect(userActivityCall).toBeDefined()

      const userActivityBody = userActivityCall?.[1]
      if (typeof userActivityBody !== 'string') {
        throw new Error('Expected user-activity payload body to be a string')
      }

      const userActivityPayload = JSON.parse(userActivityBody)
      expect(userActivityPayload).toEqual({
        dateRange: {
          start: '2026-03-01',
          end: '2026-03-07'
        },
        comparisonDateRange: {
          start: '2026-02-22',
          end: '2026-02-28'
        },
        organizationIds: ['org-1', 'org-2']
      })

      const lastPeriodCall = postCalls.find(call =>
        String(call[0]).includes('last-period-at-a-glance')
      )
      expect(lastPeriodCall).toBeDefined()

      const lastPeriodBody = lastPeriodCall?.[1]
      if (typeof lastPeriodBody !== 'string') {
        throw new Error('Expected last-period payload body to be a string')
      }

      const lastPeriodPayload = JSON.parse(lastPeriodBody)
      expect(lastPeriodPayload).toEqual({
        dateRange: {
          start: '2026-03-01',
          end: '2026-03-07'
        },
        comparisonDateRange: {
          start: '2026-02-22',
          end: '2026-02-28'
        },
        organizationIds: ['org-1', 'org-2']
      })
    })

    it('continues with partial report_data when one widget endpoint fails', async () => {
      testEnvironment.spies.fetchClient
        .spyFor('post')
        .mockImplementation(async (url: string) => {
          if (url.includes('/top-new-denial-claims')) {
            throw new InternalServerError('widget failed')
          }

          return {
            data: { source: url },
            status: 200,
            statusText: 'OK',
            headers: {},
            config: {}
          }
        })

      await service.executeBySchedulerId('sched-1')

      const createCalls = testEnvironment.spies.dataService.spyFor(
        'createOrUpdateDocument'
      ).mock.calls

      expect(createCalls[0][2].report_data).toMatchObject({
        user_activity: expect.any(Object),
        last_period_at_a_glance: expect.any(Object),
        key_updates_top_claims_resolved: expect.any(Object),
        key_updates_top_denial_insights: expect.any(Object),
        key_updates_policies_changes: expect.any(Object)
      })
      expect(
        createCalls[0][2].report_data.top_new_denial_claims
      ).toBeUndefined()
    })

    it('uses token-validated public report image URL in sent emails', async () => {
      const result = await service.executeBySchedulerId('sched-1')

      const postCalls =
        testEnvironment.spies.fetchClient.spyFor('post').mock.calls

      const emailCall = postCalls.find(([url]) =>
        url.includes('/email-digest/email-reports/send')
      )

      expect(emailCall).toBeDefined()

      const emailBody = emailCall?.[1]
      if (typeof emailBody !== 'string') {
        throw new Error('Expected email payload body to be a string')
      }

      const emailPayload = JSON.parse(emailBody)

      expect(emailPayload.reportId).toBe(result.reportId)
      expect(emailPayload.accessToken).toMatch(/^[a-f0-9]{48}$/)
      expect(emailPayload.recipients).toEqual([
        'alice@example.com',
        'bob@example.com'
      ])
    })

    it('includes internal email digest API key header when configured', async () => {
      testEnvironment.appConfig.apiWebappKey =
        'test-email-digest-service-api-key'

      await service.executeBySchedulerId('sched-1')

      const postCalls =
        testEnvironment.spies.fetchClient.spyFor('post').mock.calls

      const widgetCall = postCalls.find(([url]) =>
        String(url).includes('/email-digest/widgets/user-activity')
      )

      expect(widgetCall).toBeDefined()
      expect(widgetCall?.[2]).toEqual(
        expect.objectContaining({
          headers: expect.objectContaining({
            'Content-Type': 'application/json',
            'x-api-webapp-key': 'test-email-digest-service-api-key'
          })
        })
      )
    })

    it('makes exactly 3 createOrUpdateDocument calls — all to email_digest_reports', async () => {
      await service.executeBySchedulerId('sched-1')

      const createCalls = testEnvironment.spies.dataService.spyFor(
        'createOrUpdateDocument'
      ).mock.calls

      expect(createCalls).toHaveLength(3)
      // All 3 calls target the reports index (scheduler update is the sweep's responsibility)
      expect(createCalls[0][0]).toBe('email_digest_reports')
      expect(createCalls[1][0]).toBe('email_digest_reports')
      expect(createCalls[2][0]).toBe('email_digest_reports')
    })

    it('preview mode: skips image generation and email sending', async () => {
      const result = await service.executeBySchedulerId('sched-1', {
        previewReport: true
      })

      expect(result.deliveryStatus).toBe('success')
      expect(result.successfulRecipients).toEqual([])
      expect(result.failedRecipients).toEqual([])
      expect(result.accessToken).toMatch(/^[a-f0-9]{48}$/)

      expect(
        testEnvironment.spies.emailDigestImageService.spyFor(
          'generateReportImage'
        )
      ).not.toHaveBeenCalled()

      const postCalls =
        testEnvironment.spies.fetchClient.spyFor('post').mock.calls
      const emailCall = postCalls.find(([url]) =>
        String(url).includes('/email-digest/email-reports/send')
      )

      expect(emailCall).toBeUndefined()
    })

    it('preview mode: persists only report stub', async () => {
      await service.executeBySchedulerId('sched-1', { previewReport: true })

      const createCalls = testEnvironment.spies.dataService.spyFor(
        'createOrUpdateDocument'
      ).mock.calls

      expect(createCalls).toHaveLength(1)
      expect(createCalls[0][0]).toBe('email_digest_reports')
      expect(createCalls[0][2].image_path).toBe('')
      expect(createCalls[0][2].image_size).toBe(0)
      expect(createCalls[0][2].email_sent_at).toBeUndefined()
    })
  })
})

/**
 * End-to-end mocked flow: scheduler -> report stub -> screenshot -> report update -> emails
 */
describe('EmailDigestExecutionService: E2E mocked flow (scheduler -> report -> email status)', () => {
  const testEnvironment = createTestEnvironment()

  beforeEach(() => {
    testEnvironment.mockClear()
    jest.clearAllMocks()
  })

  it('full pipeline: scheduler loaded, stub created, image generated, report updated, emails sent', async () => {
    // Arrange: scheduler with 3 recipients
    const schedulerDoc = {
      properties: {
        ...mockScheduler,
        id: 'sched-e2e',
        title: 'E2E Weekly Report',
        email_subject: 'Your E2E Digest',
        recipients: [
          'alice@example.com',
          'bob@example.com',
          'carol@example.com'
        ],
        organization_ids: ['org-1'],
        recipients_count: 3
      }
    }
    testEnvironment.spies.dataService
      .spyFor('getDocument')
      .mockResolvedValue(schedulerDoc)
    testEnvironment.spies.dataService
      .spyFor('createOrUpdateDocument')
      .mockResolvedValue({ message: 'created' })
    testEnvironment.spies.emailDigestImageService
      .spyFor('generateReportImage')
      .mockResolvedValue({
        imagePath: 'report-images/e2e.png',
        imageSize: 102400,
        imageWidth: 1280,
        imageHeight: 2200
      })
    testEnvironment.spies.fetchClient
      .spyFor('post')
      .mockImplementation(async (url: string) => {
        if (url.includes('/email-digest/email-reports/send')) {
          return {
            data: {
              successfulRecipients: [
                'alice@example.com',
                'bob@example.com',
                'carol@example.com'
              ],
              failedRecipients: []
            },
            status: 200,
            statusText: 'OK',
            headers: {},
            config: {}
          }
        }

        return {
          data: { source: url },
          status: 200,
          statusText: 'OK',
          headers: {},
          config: {}
        }
      })

    // Act
    const executionService = new EmailDigestExecutionService(testEnvironment)
    const result = await executionService.executeBySchedulerId('sched-e2e')

    // Assert: returned result has correct delivery info
    expect(result.deliveryStatus).toBe('success')
    expect(result.successfulRecipients).toHaveLength(3)
    expect(result.failedRecipients).toHaveLength(0)
    expect(result.reportId).toBeDefined()

    // Assert: image was generated
    expect(
      testEnvironment.spies.emailDigestImageService.spyFor(
        'generateReportImage'
      )
    ).toHaveBeenCalledTimes(1)

    // Assert: single endpoint call handles sending for all recipients
    expect(
      testEnvironment.spies.fetchClient.spyFor('post')
    ).toHaveBeenCalledWith(
      'http://localhost:3000/email-digest/email-reports/send',
      expect.any(String),
      expect.objectContaining({
        headers: expect.objectContaining({
          'Content-Type': 'application/json'
        })
      })
    )

    const createCalls = testEnvironment.spies.dataService.spyFor(
      'createOrUpdateDocument'
    ).mock.calls

    // Assert: exactly 3 createOrUpdateDocument calls, all to reports index
    expect(createCalls).toHaveLength(3)

    // Call 1: report stub (pre-screenshot, placeholder image fields)
    expect(createCalls[0][0]).toBe('email_digest_reports')
    expect(createCalls[0][2].recipients_sent_to).toEqual([])
    expect(createCalls[0][2].access_token).toBeDefined()
    expect(createCalls[0][2].image_path).toBe('')
    expect(createCalls[0][2].image_size).toBe(0)

    // Call 2: report updated with image fields
    expect(createCalls[1][0]).toBe('email_digest_reports')
    expect(createCalls[1][2].image_path).toBe('report-images/e2e.png')
    expect(createCalls[1][2].image_size).toBe(102400)

    // Call 3: report updated with final delivery info
    expect(createCalls[2][0]).toBe('email_digest_reports')
    expect(createCalls[2][2].recipients_sent_to).toEqual([
      'alice@example.com',
      'bob@example.com',
      'carol@example.com'
    ])
    expect(createCalls[2][2].email_sent_at).toBeDefined()
  })
})
