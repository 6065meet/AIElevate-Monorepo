import request from 'supertest'
import { InternalServerError } from '@/library-common-resources/errors/exceptions'
import { createFixture } from '@/library-common-resources/testing/utils'
import { EmailDigestDomain } from '@/library-common-resources/validators/domains/EmailDigest'
import { TestUtils } from '@/src/lib/tests/TestUtils'

describe('email-digest routes', () => {
  const testEnvironment = TestUtils.createTestEnvironment()
  const VALID_PUBLIC_ACCESS_TOKEN =
    'e0ee7605691adf7021e47e326e2a531ff16349078551570a'
  const INTERNAL_SERVICE_API_KEY = 'test-email-digest-service-api-key'

  beforeEach(() => {
    testEnvironment.mockClear()
    testEnvironment.appConfig.apiWebappKey = ''
  })

  describe('GET /email-digest/reports', () => {
    const mockReportItem =
      EmailDigestDomain.validators.EmailDigestReportsSchema.parse({
        id: 'report-1',
        scheduler_id: 'scheduler-1',
        description: 'Weekly Digest',
        frequency: 'weekly',
        access_token: VALID_PUBLIC_ACCESS_TOKEN,
        generated_at: '2026-03-10T00:00:00.000Z',
        image_size: 204800,
        image_width: 1280,
        image_height: 2200,
        recipients_sent_to: ['test@example.com']
      })

    const mockReportsResponse =
      EmailDigestDomain.validators.EmailDigestReportsGetResponseSchema.parse({
        data: [mockReportItem],
        metadata: {
          pagination: {
            type: 'offset',
            page: 1,
            size: 20,
            total: 1,
            totalPages: 1,
            hasMore: false
          }
        }
      })

    it('success: returns reports list from controller', async () => {
      testEnvironment.spies.emailDigestController
        .spyFor('getReports')
        .mockResolvedValue(mockReportsResponse)

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .get('/email-digest/reports')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')

      expect(res.status).toBe(200)
      expect(res.body).toEqual(JSON.parse(JSON.stringify(mockReportsResponse)))
      expect(
        testEnvironment.spies.emailDigestController.spyFor('getReports')
      ).toHaveBeenCalled()
    })

    it('success: returns empty list when no reports exist', async () => {
      const emptyResponse = {
        data: [],
        metadata: {
          pagination: {
            type: 'offset',
            page: 1,
            size: 20,
            total: 0,
            totalPages: 0,
            hasMore: false
          }
        }
      } satisfies EmailDigestDomain.EmailDigestReportsGetResponse

      testEnvironment.spies.emailDigestController
        .spyFor('getReports')
        .mockResolvedValue(emptyResponse)

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .get('/email-digest/reports')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')

      expect(res.status).toBe(200)
      expect(res.body.data).toEqual([])
    })

    it('success: accepts distinctFields and returns distinctData metadata', async () => {
      const distinctResponse =
        EmailDigestDomain.validators.EmailDigestReportsGetResponseSchema.parse({
          data: [],
          distinctData: [
            { recipients_sent_to: 'alice@example.com' },
            { recipients_sent_to: 'bob@example.com' }
          ],
          metadata: {
            pagination: {
              type: 'offset',
              page: 1,
              size: 2,
              total: 2,
              totalPages: 1,
              hasMore: false
            },
            sort: [['recipients_sent_to', 'asc']]
          }
        })

      const getReportsSpy =
        testEnvironment.spies.emailDigestController.spyFor('getReports')
      getReportsSpy.mockResolvedValue(distinctResponse)

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .get('/email-digest/reports')
        .query({ distinctFields: 'recipients_sent_to' })
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')

      expect(res.status).toBe(200)
      expect(res.body.distinctData).toEqual(distinctResponse.distinctData)
      expect(res.body.metadata.sort).toEqual([['recipients_sent_to', 'asc']])
      expect(getReportsSpy).toHaveBeenCalledWith(
        expect.objectContaining({ distinctFields: ['recipients_sent_to'] }),
        expect.any(Object)
      )
    })

    it('error: rejects invalid distinctFields values', async () => {
      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .get('/email-digest/reports')
        .query({ distinctFields: 'not_a_real_field' })
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')

      expect(res.status).toBe(400)
      expect(
        testEnvironment.spies.emailDigestController.spyFor('getReports')
      ).not.toHaveBeenCalled()
    })

    it('error: returns 500 when controller throws', async () => {
      testEnvironment.spies.emailDigestController
        .spyFor('getReports')
        .mockRejectedValue(new InternalServerError('Elasticsearch unavailable'))

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .get('/email-digest/reports')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')

      expect(res.status).toBe(500)
      expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalled()
    })
  })

  describe('GET /email-digest/email-reports/:reportId/details', () => {
    it('success: returns report details when token is valid', async () => {
      const mockReportDetails =
        EmailDigestDomain.validators.EmailDigestReportsPublicReportDetailsSchema.parse(
          {
            id: 'report-1',
            scheduler_id: 'scheduler-1',
            description: 'Weekly Digest',
            frequency: 'weekly',
            access_token: VALID_PUBLIC_ACCESS_TOKEN,
            generated_at: '2026-03-10T00:00:00.000Z',
            image_size: 204800,
            image_width: 1280,
            image_height: 2200,
            recipients_sent_to: ['test@example.com']
          }
        )

      testEnvironment.spies.emailDigestController
        .spyFor('getPublicReport')
        .mockResolvedValue(mockReportDetails)

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .get('/email-digest/email-reports/report-1/details')
        .query({ access_token: VALID_PUBLIC_ACCESS_TOKEN })
        .set('x-request-id', 'test-req-id')

      expect(res.status).toBe(200)
      expect(res.body).toEqual(JSON.parse(JSON.stringify(mockReportDetails)))
      expect(
        testEnvironment.spies.emailDigestController.spyFor('getPublicReport')
      ).toHaveBeenCalled()
    })

    it('success: does not rate limit repeated public report detail requests', async () => {
      const mockReportDetails =
        EmailDigestDomain.validators.EmailDigestReportsPublicReportDetailsSchema.parse(
          {
            id: 'report-1',
            scheduler_id: 'scheduler-1',
            description: 'Weekly Digest',
            frequency: 'weekly',
            access_token: VALID_PUBLIC_ACCESS_TOKEN,
            generated_at: '2026-03-10T00:00:00.000Z',
            image_size: 204800,
            image_width: 1280,
            image_height: 2200,
            recipients_sent_to: ['test@example.com']
          }
        )

      testEnvironment.spies.emailDigestController
        .spyFor('getPublicReport')
        .mockResolvedValue(mockReportDetails)

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const responses = await Promise.all(
        Array.from({ length: 31 }, () =>
          request(app)
            .get('/email-digest/email-reports/report-1/details')
            .query({ access_token: VALID_PUBLIC_ACCESS_TOKEN })
            .set('x-request-id', 'test-req-id')
        )
      )

      expect(responses.map(response => response.status)).not.toContain(429)
      expect(responses.every(response => response.status === 200)).toBe(true)
    })

    it('error: returns 400 when token format is invalid', async () => {
      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .get('/email-digest/email-reports/report-1/details')
        .query({ access_token: 'invalid' })
        .set('x-request-id', 'test-req-id')

      expect(res.status).toBe(400)
    })
  })

  describe('GET /email-digest/email-reports/:reportId/validate', () => {
    it('success: returns valid true when token is valid', async () => {
      testEnvironment.spies.emailDigestController
        .spyFor('validatePublicReportAccessToken')
        .mockResolvedValue(undefined)

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .get('/email-digest/email-reports/report-1/validate')
        .query({ access_token: VALID_PUBLIC_ACCESS_TOKEN })
        .set('x-request-id', 'test-req-id')

      expect(res.status).toBe(200)
      expect(res.body).toEqual({ valid: true })
      expect(
        testEnvironment.spies.emailDigestController.spyFor(
          'validatePublicReportAccessToken'
        )
      ).toHaveBeenCalled()
    })

    it('error: returns 400 when token format is invalid', async () => {
      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .get('/email-digest/email-reports/report-1/validate')
        .query({ access_token: 'invalid' })
        .set('x-request-id', 'test-req-id')

      expect(res.status).toBe(400)
    })
  })

  describe('POST /email-digest/email-reports/send', () => {
    const validBody = {
      ...createFixture(
        EmailDigestDomain.validators.EmailDigestReportsSendEmailRequestSchema
      ),
      recipients: ['alice@example.com', 'bob@example.com'],
      subject: 'Weekly digest',
      reportTitle: 'Weekly Digest',
      reportId: 'report-1',
      accessToken: VALID_PUBLIC_ACCESS_TOKEN
    }

    it('success: returns successful and failed recipients arrays', async () => {
      testEnvironment.spies.emailDigestController
        .spyFor('sendPublicReportEmails')
        .mockResolvedValue({
          successfulRecipients: ['alice@example.com'],
          failedRecipients: ['bob@example.com']
        })

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .post('/email-digest/email-reports/send')
        .set('x-request-id', 'test-req-id')
        .send(validBody)

      expect(res.status).toBe(200)
      expect(res.body).toEqual({
        successfulRecipients: ['alice@example.com'],
        failedRecipients: ['bob@example.com']
      })
      expect(
        testEnvironment.spies.emailDigestController.spyFor(
          'sendPublicReportEmails'
        )
      ).toHaveBeenCalledWith(validBody, expect.any(Object))
    })

    it('error: returns 400 when request body is invalid', async () => {
      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .post('/email-digest/email-reports/send')
        .set('x-request-id', 'test-req-id')
        .send({
          recipients: ['not-an-email'],
          subject: '',
          reportTitle: '',
          reportId: 'report-1',
          accessToken: 'invalid'
        })

      expect(res.status).toBe(400)
    })
  })

  describe('POST /email-digest/email-reports/report-data', () => {
    const validBody = {
      ...createFixture(
        EmailDigestDomain.validators.EmailDigestReportDataRequestSchema
      ),
      dateRange: { start: '2026-01-01', end: '2026-01-07' },
      comparisonDateRange: { start: '2025-12-25', end: '2025-12-31' }
    }

    const mockResponse = {
      report_data: {
        user_activity: {
          data: {
            user_login: null,
            claims_viewed: null,
            file_837_downloaded: null
          }
        },
        top_new_denial_claims: {
          data: null
        },
        last_period_at_a_glance: {
          data: null
        },
        key_updates_top_claims_resolved: {
          data: null
        },
        key_updates_top_denial_insights: {
          data: null
        },
        key_updates_policies_changes: {
          data: null
        }
      }
    } satisfies EmailDigestDomain.EmailDigestReportDataResponse

    it('success: returns full report_data payload', async () => {
      testEnvironment.spies.emailDigestController
        .spyFor('getReportData')
        .mockResolvedValue(mockResponse)

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .post('/email-digest/email-reports/report-data')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')
        .send(validBody)

      expect(res.status).toBe(200)
      expect(res.body).toEqual(mockResponse)
      expect(
        testEnvironment.spies.emailDigestController.spyFor('getReportData')
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          dateRange: validBody.dateRange,
          comparisonDateRange: validBody.comparisonDateRange
        })
      )
    })

    it('error: returns 400 when comparisonDateRange is missing', async () => {
      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .post('/email-digest/email-reports/report-data')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')
        .send({ dateRange: { start: '2026-01-01', end: '2026-01-07' } })

      expect(res.status).toBe(400)
    })

    it('error: returns 401 when user is not authenticated in local mode', async () => {
      testEnvironment.appConfig.nodeEnv = 'local'

      const app = TestUtils.createTestApp(testEnvironment, {
        expressCreateOptions: {
          preMiddlewares: [
            TestUtils.mockUserMiddleware({ isAuthenticated: false })
          ]
        }
      }).expressApp

      const res = await request(app)
        .post('/email-digest/email-reports/report-data')
        .set('x-request-id', 'test-req-id')
        .send(validBody)

      expect(res.status).toBe(401)
    })
  })

  describe('POST /email-digest/email-reports/preview', () => {
    const validBody = createFixture(
      EmailDigestDomain.validators.EmailDigestSchedulersCreateRequestSchema
    )

    it('success: returns reportId and accessToken', async () => {
      testEnvironment.spies.emailDigestController
        .spyFor('createSchedulerPreview')
        .mockResolvedValue({
          reportId: 'preview-report-1',
          accessToken: VALID_PUBLIC_ACCESS_TOKEN
        })

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .post('/email-digest/email-reports/preview')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')
        .send(validBody)

      expect(res.status).toBe(200)
      expect(res.body).toEqual({
        reportId: 'preview-report-1',
        accessToken: VALID_PUBLIC_ACCESS_TOKEN
      })
      expect(
        testEnvironment.spies.emailDigestController.spyFor(
          'createSchedulerPreview'
        )
      ).toHaveBeenCalledWith(validBody, expect.any(Object))
    })

    it('error: returns 401 when user is not authenticated in local mode', async () => {
      testEnvironment.appConfig.nodeEnv = 'local'

      const app = TestUtils.createTestApp(testEnvironment, {
        expressCreateOptions: {
          preMiddlewares: [
            TestUtils.mockUserMiddleware({ isAuthenticated: false })
          ]
        }
      }).expressApp

      const res = await request(app)
        .post('/email-digest/email-reports/preview')
        .set('x-request-id', 'test-req-id')
        .send(validBody)

      expect(res.status).toBe(401)
    })
  })

  describe('internal API key enforcement for email digest internal endpoints', () => {
    beforeEach(() => {
      testEnvironment.appConfig.apiWebappKey = INTERNAL_SERVICE_API_KEY
    })

    it('returns 401 for widget endpoint when internal API key is missing', async () => {
      const app = TestUtils.createTestApp(testEnvironment).expressApp

      const res = await request(app)
        .post('/email-digest/widgets/user-activity')
        .set('x-request-id', 'test-req-id')
        .send({
          ...createFixture(
            EmailDigestDomain.validators
              .EmailDigestWidgetUserActivityRequestSchema
          ),
          dateRange: { start: '2026-01-01', end: '2026-01-07' },
          comparisonDateRange: { start: '2025-12-25', end: '2025-12-31' }
        })

      expect(res.status).toBe(401)
    })

    it('returns 401 for send endpoint when internal API key is invalid', async () => {
      const app = TestUtils.createTestApp(testEnvironment).expressApp

      const res = await request(app)
        .post('/email-digest/email-reports/send')
        .set('x-request-id', 'test-req-id')
        .set('x-api-webapp-key', 'wrong-key')
        .send({
          ...createFixture(
            EmailDigestDomain.validators
              .EmailDigestReportsSendEmailRequestSchema
          ),
          recipients: ['alice@example.com'],
          subject: 'Weekly digest',
          reportTitle: 'Weekly Digest',
          reportId: 'report-1',
          accessToken: VALID_PUBLIC_ACCESS_TOKEN
        })

      expect(res.status).toBe(401)
    })

    it('allows widget endpoint when internal API key is valid', async () => {
      const mockWidgetResponse = createFixture(
        EmailDigestDomain.validators.EmailDigestWidgetUserActivityResponseSchema
      )
      testEnvironment.spies.emailDigestController
        .spyFor('getWidgetUserActivity')
        .mockResolvedValue(mockWidgetResponse)

      const app = TestUtils.createTestApp(testEnvironment).expressApp

      const res = await request(app)
        .post('/email-digest/widgets/user-activity')
        .set('x-request-id', 'test-req-id')
        .set('x-api-webapp-key', INTERNAL_SERVICE_API_KEY)
        .send({
          ...createFixture(
            EmailDigestDomain.validators
              .EmailDigestWidgetUserActivityRequestSchema
          ),
          dateRange: { start: '2026-01-01', end: '2026-01-07' },
          comparisonDateRange: { start: '2025-12-25', end: '2025-12-31' }
        })

      expect(res.status).toBe(200)
    })
  })

  describe('POST /email-digest/widgets/user-activity', () => {
    const validBody = createFixture(
      EmailDigestDomain.validators.EmailDigestWidgetUserActivityRequestSchema
    )
    validBody.dateRange = { start: '2026-01-01', end: '2026-01-07' }
    validBody.comparisonDateRange = { start: '2025-12-25', end: '2025-12-31' }

    const mockWidgetResponse = createFixture(
      EmailDigestDomain.validators.EmailDigestWidgetUserActivityResponseSchema
    )

    it('success: returns 200 with schema-valid fake payload', async () => {
      testEnvironment.spies.emailDigestController
        .spyFor('getWidgetUserActivity')
        .mockResolvedValue(mockWidgetResponse)

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .post('/email-digest/widgets/user-activity')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')
        .send(validBody)

      expect(res.status).toBe(200)
      expect(res.body).toEqual(mockWidgetResponse)
      expect(
        testEnvironment.spies.emailDigestController.spyFor(
          'getWidgetUserActivity'
        )
      ).toHaveBeenCalled()
    })

    it('error: returns 400 when dateRange is missing', async () => {
      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .post('/email-digest/widgets/user-activity')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')
        .send({})

      expect(res.status).toBe(400)
    })

    it('error: returns 400 when dateRange.start is in wrong format', async () => {
      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .post('/email-digest/widgets/user-activity')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')
        .send({
          dateRange: { start: '01/01/2026', end: '2026-01-07' },
          comparisonDateRange: { start: '2025-12-25', end: '2025-12-31' }
        })

      expect(res.status).toBe(400)
    })
  })

  describe('POST /email-digest/widgets/top-new-denial-claims', () => {
    const validBody = createFixture(
      EmailDigestDomain.validators
        .EmailDigestWidgetTopNewDenialClaimsRequestSchema
    )
    validBody.dateRange = { start: '2026-01-01', end: '2026-01-07' }

    const mockWidgetResponse = createFixture(
      EmailDigestDomain.validators
        .EmailDigestWidgetTopNewDenialClaimsResponseSchema
    )

    it('success: returns 200 with schema-valid fake payload', async () => {
      testEnvironment.spies.emailDigestController
        .spyFor('getWidgetTopNewDenialClaims')
        .mockResolvedValue(mockWidgetResponse)

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .post('/email-digest/widgets/top-new-denial-claims')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')
        .send(validBody)

      expect(res.status).toBe(200)
      expect(res.body).toEqual(mockWidgetResponse)
      expect(
        testEnvironment.spies.emailDigestController.spyFor(
          'getWidgetTopNewDenialClaims'
        )
      ).toHaveBeenCalled()
    })

    it('error: returns 400 when dateRange is missing', async () => {
      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .post('/email-digest/widgets/top-new-denial-claims')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')
        .send({})

      expect(res.status).toBe(400)
    })

    it('error: returns 400 when start is after end', async () => {
      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .post('/email-digest/widgets/top-new-denial-claims')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')
        .send({ dateRange: { start: '2026-01-10', end: '2026-01-07' } })

      expect(res.status).toBe(400)
    })
  })

  describe('POST /email-digest/widgets/last-period-at-a-glance', () => {
    const validBody = createFixture(
      EmailDigestDomain.validators
        .EmailDigestWidgetLastPeriodAtAGlanceRequestSchema
    )
    validBody.dateRange = { start: '2026-01-01', end: '2026-01-07' }
    validBody.comparisonDateRange = { start: '2025-12-25', end: '2025-12-31' }

    const mockWidgetResponse = {
      data: {
        points: [
          { date: '2026-01-01T00:00:00Z', value: 10 },
          { date: '2026-01-02T00:00:00Z', value: 20 },
          { date: '2026-01-03T00:00:00Z', value: 15 }
        ],
        revenue_recovered: {
          value: 100,
          trend: {
            value: 20,
            percent: 25
          }
        },
        claims_resolved: {
          value: 10,
          trend: {
            value: 2,
            percent: 25
          }
        },
        average_denials_per_day: {
          value: 1,
          trend: {
            value: 0.2,
            percent: 25
          }
        }
      }
    }

    it('success: returns 200 with schema-valid fake payload', async () => {
      testEnvironment.spies.emailDigestController
        .spyFor('getWidgetLastPeriodAtAGlance')
        .mockResolvedValue(mockWidgetResponse)

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .post('/email-digest/widgets/last-period-at-a-glance')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')
        .send(validBody)

      expect(res.status).toBe(200)
      expect(res.body).toEqual(mockWidgetResponse)
      expect(
        testEnvironment.spies.emailDigestController.spyFor(
          'getWidgetLastPeriodAtAGlance'
        )
      ).toHaveBeenCalled()
    })

    it('error: returns 400 when dateRange is missing', async () => {
      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .post('/email-digest/widgets/last-period-at-a-glance')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')
        .send({})

      expect(res.status).toBe(400)
    })

    it('error: returns 400 when dateRange dates are invalid calendar dates', async () => {
      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .post('/email-digest/widgets/last-period-at-a-glance')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')
        .send({ dateRange: { start: '2026-02-30', end: '2026-03-07' } })

      expect(res.status).toBe(400)
    })

    it('error: returns 400 when comparisonDateRange is missing', async () => {
      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .post('/email-digest/widgets/last-period-at-a-glance')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')
        .send({ dateRange: { start: '2026-01-10', end: '2026-01-16' } })

      expect(res.status).toBe(400)
    })

    it('success: accepts required comparisonDateRange', async () => {
      testEnvironment.spies.emailDigestController
        .spyFor('getWidgetLastPeriodAtAGlance')
        .mockResolvedValue(mockWidgetResponse)

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .post('/email-digest/widgets/last-period-at-a-glance')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')
        .send({
          dateRange: { start: '2026-01-10', end: '2026-01-16' },
          comparisonDateRange: { start: '2026-01-03', end: '2026-01-09' }
        })

      expect(res.status).toBe(200)
      expect(
        testEnvironment.spies.emailDigestController.spyFor(
          'getWidgetLastPeriodAtAGlance'
        )
      ).toHaveBeenCalledWith({
        dateRange: { start: '2026-01-10', end: '2026-01-16' },
        comparisonDateRange: { start: '2026-01-03', end: '2026-01-09' }
      })
    })
  })

  describe('POST /email-digest/widgets/key-updates-top-claims-resolved', () => {
    const validBody = createFixture(
      EmailDigestDomain.validators
        .EmailDigestWidgetKeyUpdatesTopClaimsResolvedRequestSchema
    )
    validBody.dateRange = { start: '2026-01-01', end: '2026-01-07' }

    const mockWidgetResponse = createFixture(
      EmailDigestDomain.validators
        .EmailDigestWidgetKeyUpdatesTopClaimsResolvedResponseSchema
    )

    it('success: returns 200 with schema-valid fake payload', async () => {
      testEnvironment.spies.emailDigestController
        .spyFor('getWidgetKeyUpdatesTopClaimsResolved')
        .mockResolvedValue(mockWidgetResponse)

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .post('/email-digest/widgets/key-updates-top-claims-resolved')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')
        .send(validBody)

      expect(res.status).toBe(200)
      expect(res.body).toEqual(mockWidgetResponse)
      expect(
        testEnvironment.spies.emailDigestController.spyFor(
          'getWidgetKeyUpdatesTopClaimsResolved'
        )
      ).toHaveBeenCalled()
    })

    it('error: returns 400 when dateRange is missing', async () => {
      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .post('/email-digest/widgets/key-updates-top-claims-resolved')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')
        .send({})

      expect(res.status).toBe(400)
    })

    it('error: returns 400 when start is after end', async () => {
      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .post('/email-digest/widgets/key-updates-top-claims-resolved')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')
        .send({ dateRange: { start: '2026-01-10', end: '2026-01-07' } })

      expect(res.status).toBe(400)
    })
  })

  describe('POST /email-digest/widgets/key-updates-top-denial-insights', () => {
    const validBody = createFixture(
      EmailDigestDomain.validators
        .EmailDigestWidgetKeyUpdatesTopDenialInsightsRequestSchema
    )
    validBody.dateRange = { start: '2026-01-01', end: '2026-01-07' }

    const mockWidgetResponse = createFixture(
      EmailDigestDomain.validators
        .EmailDigestWidgetKeyUpdatesTopDenialInsightsResponseSchema
    )

    it('success: returns 200 with schema-valid fake payload', async () => {
      testEnvironment.spies.emailDigestController
        .spyFor('getWidgetKeyUpdatesTopDenialInsights')
        .mockResolvedValue(mockWidgetResponse)

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .post('/email-digest/widgets/key-updates-top-denial-insights')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')
        .send(validBody)

      expect(res.status).toBe(200)
      expect(res.body).toEqual(mockWidgetResponse)
      expect(
        testEnvironment.spies.emailDigestController.spyFor(
          'getWidgetKeyUpdatesTopDenialInsights'
        )
      ).toHaveBeenCalled()
    })

    it('error: returns 400 when dateRange is missing', async () => {
      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .post('/email-digest/widgets/key-updates-top-denial-insights')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')
        .send({})

      expect(res.status).toBe(400)
    })

    it('error: returns 400 when start is after end', async () => {
      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .post('/email-digest/widgets/key-updates-top-denial-insights')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')
        .send({ dateRange: { start: '2026-01-10', end: '2026-01-07' } })

      expect(res.status).toBe(400)
    })
  })

  describe('POST /email-digest/widgets/key-updates-policies-changes', () => {
    const validBody = createFixture(
      EmailDigestDomain.validators
        .EmailDigestWidgetKeyUpdatesPoliciesChangesRequestSchema
    )
    validBody.dateRange = { start: '2026-01-01', end: '2026-01-07' }

    const mockWidgetResponse = createFixture(
      EmailDigestDomain.validators
        .EmailDigestWidgetKeyUpdatesPoliciesChangesResponseSchema
    )

    it('success: returns 200 with schema-valid fake payload', async () => {
      testEnvironment.spies.emailDigestController
        .spyFor('getWidgetKeyUpdatesPoliciesChanges')
        .mockReturnValue(mockWidgetResponse)

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .post('/email-digest/widgets/key-updates-policies-changes')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')
        .send(validBody)

      expect(res.status).toBe(200)
      expect(res.body).toEqual(mockWidgetResponse)
      expect(
        testEnvironment.spies.emailDigestController.spyFor(
          'getWidgetKeyUpdatesPoliciesChanges'
        )
      ).toHaveBeenCalled()
    })

    it('error: returns 400 when dateRange is missing', async () => {
      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .post('/email-digest/widgets/key-updates-policies-changes')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')
        .send({})

      expect(res.status).toBe(400)
    })

    it('error: returns 400 when start is after end', async () => {
      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .post('/email-digest/widgets/key-updates-policies-changes')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')
        .send({ dateRange: { start: '2026-01-10', end: '2026-01-07' } })

      expect(res.status).toBe(400)
    })
  })
})
