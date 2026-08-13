import request from 'supertest'
import type { FeedbackDomain } from '@/library-common-resources/validators/domains/Feedback'
import { TestUtils } from '@/src/lib/tests/TestUtils'

describe('feedback routes', () => {
  const testEnvironment = TestUtils.createTestEnvironment()
  const authTestEnvironment = TestUtils.createTestEnvironment({
    baseEnvironment: {
      appConfig: {
        // Force local to prevent localhost bypass masking auth failures.
        nodeEnv: 'local'
      }
    }
  })

  const requestHeaders = {
    'x-request-id': 'test-req-id',
    'x-user-id': 'test@example.com'
  }

  const buildApp = (
    environment = testEnvironment,
    options?: Parameters<typeof TestUtils.createTestApp>[1]
  ) => TestUtils.createTestApp(environment, options).expressApp

  const baseValidBody: FeedbackDomain.FeedbackCreateRequest = {
    feedbackType: 'positive',
    feature: 'claim_flow_recommendation',
    target: {
      type: 'service',
      serviceId: 'service-123'
    },
    metadata: {
      recommendationId: 'rec-1',
      recommendationText:
        'Submit a first-level appeal for 99214 - Office Visit, Moderate Complexity.'
    }
  }

  beforeEach(() => {
    testEnvironment.mockClear()
    authTestEnvironment.mockClear()
  })

  describe('POST /feedback', () => {
    it('returns 401 when the request is unauthenticated', async () => {
      const app = buildApp(authTestEnvironment, {
        expressCreateOptions: {
          preMiddlewares: [
            TestUtils.mockUserMiddleware({
              isAuthenticated: false
            })
          ]
        }
      })

      const response = await request(app)
        .post('/feedback')
        .set(requestHeaders)
        .send(baseValidBody)

      expect(response.status).toBe(401)
      expect(
        authTestEnvironment.spies.feedbackController.spyFor('submitFeedback')
      ).not.toHaveBeenCalled()
    })

    it('logs the feedback event and returns the success message', async () => {
      const app = buildApp()
      const loggerInfoSpy = testEnvironment.spies.logger.spyFor('info')

      const response = await request(app)
        .post('/feedback')
        .set({
          ...requestHeaders,
          'user-agent': 'JestAgent/1.0',
          'accept-language': 'en-US,en;q=0.9',
          referer: 'https://app.example.test/claims/123',
          'sec-ch-ua': '"Chromium";v="125"',
          'sec-ch-ua-mobile': '?0',
          'sec-ch-ua-platform': '"macOS"'
        })
        .send({
          ...baseValidBody,
          comment: 'Looks good',
          organizationIds: ['org-1', 'org-2'],
          client: {
            locale: 'en-US',
            timezone: 'America/Los_Angeles',
            colorScheme: 'light'
          }
        })

      expect(response.status).toBe(200)
      expect(response.body).toEqual({
        status: 'success'
      })

      const submitSpy =
        testEnvironment.spies.feedbackController.spyFor('submitFeedback')
      expect(submitSpy).toHaveBeenCalledTimes(1)

      const [calledBody, calledReq, calledUserContext] = submitSpy.mock.calls[0]

      expect(calledBody).toMatchObject({
        feedbackType: 'positive',
        feature: 'claim_flow_recommendation',
        comment: 'Looks good',
        organizationIds: ['org-1', 'org-2'],
        client: {
          locale: 'en-US',
          timezone: 'America/Los_Angeles',
          colorScheme: 'light'
        }
      })
      expect(calledReq.headers['user-agent']).toBe('JestAgent/1.0')
      expect(calledReq.headers.referer).toBe(
        'https://app.example.test/claims/123'
      )
      expect(calledReq.headers['sec-ch-ua']).toBe('"Chromium";v="125"')
      expect(calledUserContext).toEqual(
        expect.objectContaining({
          requestId: 'test-req-id',
          userId: 'test@example.com'
        })
      )

      const feedbackLog = loggerInfoSpy.mock.calls.find(([entry]) => {
        return (
          typeof entry === 'object' &&
          entry !== null &&
          'message' in entry &&
          entry.message === 'Feedback submitted'
        )
      })
      expect(feedbackLog).toBeDefined()
      expect(feedbackLog?.[0]).toMatchObject({
        message: 'Feedback submitted',
        requestId: 'test-req-id',
        userId: 'test@example.com',
        metadata: {
          feedbackType: 'positive',
          feature: 'claim_flow_recommendation',
          target: { type: 'service', serviceId: 'service-123' },
          comment: 'Looks good',
          organizationIds: ['org-1', 'org-2'],
          metadata: {
            recommendationId: 'rec-1',
            recommendationText:
              'Submit a first-level appeal for 99214 - Office Visit, Moderate Complexity.'
          },
          client: {
            submitted: {
              locale: 'en-US',
              timezone: 'America/Los_Angeles',
              colorScheme: 'light'
            },
            headers: {
              userAgent: 'JestAgent/1.0',
              acceptLanguage: 'en-US,en;q=0.9',
              referer: 'https://app.example.test/claims/123',
              clientHints: {
                'sec-ch-ua': '"Chromium";v="125"',
                'sec-ch-ua-mobile': '?0',
                'sec-ch-ua-platform': '"macOS"'
              }
            }
          }
        }
      })
    })

    it('accepts requests without organizationIds', async () => {
      const app = buildApp()

      const response = await request(app)
        .post('/feedback')
        .set(requestHeaders)
        .send(baseValidBody)

      expect(response.status).toBe(200)
      expect(
        testEnvironment.spies.feedbackController.spyFor('submitFeedback')
      ).toHaveBeenCalledTimes(1)
    })

    it('rejects negative feedback without a comment', async () => {
      const app = buildApp()

      const response = await request(app)
        .post('/feedback')
        .set(requestHeaders)
        .send({
          ...baseValidBody,
          feedbackType: 'negative'
        })

      expect(response.status).toBe(400)
      expect(
        testEnvironment.spies.feedbackController.spyFor('submitFeedback')
      ).not.toHaveBeenCalled()
    })

    it('rejects metadata that is missing required feature-specific fields', async () => {
      const app = buildApp()

      const response = await request(app)
        .post('/feedback')
        .set(requestHeaders)
        .send({
          ...baseValidBody,
          feature: 'kpi_card',
          metadata: {}
        })

      expect(response.status).toBe(400)
      expect(
        testEnvironment.spies.feedbackController.spyFor('submitFeedback')
      ).not.toHaveBeenCalled()
    })
  })
})
