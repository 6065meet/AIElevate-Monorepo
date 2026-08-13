import request from 'supertest'
import { createFixture } from '@/library-common-resources/testing/utils'
import { RecoveryTimelineDomain } from '@/library-common-resources/validators/domains/RecoveryTimeline'
import { ServiceDomain } from '@/library-common-resources/validators/domains/Service'
import { TestUtils } from '@/src/lib/tests/TestUtils'

describe('services routes', () => {
  const claimFlowV2DefaultFlag = {
    versions: [{ value: 2, enabled: true }],
    defaultVersion: 2
  }

  const claimFlowV1DefaultFlag = {
    versions: [{ value: 1, enabled: true }],
    defaultVersion: 1
  }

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

  beforeEach(() => {
    testEnvironment.mockClear()
    authTestEnvironment.mockClear()
  })

  describe('GET /beta/services', () => {
    it('returns 401 when the request is unauthenticated', async () => {
      authTestEnvironment.spies.launchDarklyClient
        .spyFor('getFeatureFlagsCache')
        .mockReturnValue(claimFlowV2DefaultFlag)

      const app = buildApp(authTestEnvironment, {
        expressCreateOptions: {
          preMiddlewares: [
            TestUtils.mockUserMiddleware({ isAuthenticated: false })
          ]
        }
      })

      const response = await request(app)
        .get('/beta/services')
        .set(requestHeaders)

      expect(response.status).toBe(401)
      expect(
        authTestEnvironment.spies.serviceController.spyFor(
          'getServicesWithListParams'
        )
      ).not.toHaveBeenCalled()
    })

    it('returns 404 when claim flow v2 is disabled', async () => {
      testEnvironment.spies.launchDarklyClient
        .spyFor('getFeatureFlagsCache')
        .mockReturnValue(claimFlowV1DefaultFlag)

      const app = buildApp()
      const response = await request(app)
        .get('/beta/services')
        .set(requestHeaders)

      expect(response.status).toBe(404)
      expect(
        testEnvironment.spies.serviceController.spyFor(
          'getServicesWithListParams'
        )
      ).not.toHaveBeenCalled()
    })

    it('calls getServicesWithListParams and returns the response', async () => {
      const responseBody =
        ServiceDomain.validators.ServiceGetListResponseSchema.parse({
          data: [createFixture(ServiceDomain.validators.ServiceListItemSchema)],
          metadata: {
            pagination: {
              type: 'offset',
              page: 1,
              size: 10,
              total: 1,
              totalPages: 1,
              hasMore: false
            },
            filter: [],
            filterOr: [],
            sort: [['id', 'asc']]
          }
        })

      testEnvironment.spies.launchDarklyClient
        .spyFor('getFeatureFlagsCache')
        .mockReturnValue(claimFlowV2DefaultFlag)

      testEnvironment.spies.serviceController
        .spyFor('getServicesWithListParams')
        .mockResolvedValue(responseBody)

      const app = buildApp()
      const response = await request(app)
        .get('/beta/services')
        .query({ type: 'offset', page: 1, size: 10, 'sort[0]': 'id:asc' })
        .set(requestHeaders)

      expect(response.status).toBe(200)
      expect(response.body).toEqual(responseBody)
      expect(
        testEnvironment.spies.serviceController.spyFor(
          'getServicesWithListParams'
        )
      ).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'offset', page: 1, size: 10 }),
        expect.objectContaining({
          requestId: 'test-req-id',
          userId: 'test@example.com'
        })
      )
    })
  })

  describe('GET /beta/services/:serviceId/timeline', () => {
    it('returns 401 when the request is unauthenticated', async () => {
      authTestEnvironment.spies.launchDarklyClient
        .spyFor('getFeatureFlagsCache')
        .mockReturnValue(claimFlowV2DefaultFlag)

      const app = buildApp(authTestEnvironment, {
        expressCreateOptions: {
          preMiddlewares: [
            TestUtils.mockUserMiddleware({ isAuthenticated: false })
          ]
        }
      })

      const response = await request(app)
        .get('/beta/services/svc-123/timeline')
        .set(requestHeaders)

      expect(response.status).toBe(401)
      expect(
        authTestEnvironment.spies.serviceController.spyFor(
          'getRecoveryTimelineByService'
        )
      ).not.toHaveBeenCalled()
    })

    it('returns 404 when claim flow v2 is disabled', async () => {
      testEnvironment.spies.launchDarklyClient
        .spyFor('getFeatureFlagsCache')
        .mockReturnValue(claimFlowV1DefaultFlag)

      const app = buildApp()
      const response = await request(app)
        .get('/beta/services/svc-123/timeline')
        .set(requestHeaders)

      expect(response.status).toBe(404)
      expect(
        testEnvironment.spies.serviceController.spyFor(
          'getRecoveryTimelineByService'
        )
      ).not.toHaveBeenCalled()
    })

    it('calls getRecoveryTimelineByService with the service id and returns the response', async () => {
      const responseBody = createFixture(
        RecoveryTimelineDomain.validators.RecoveryTimelineResponseSchema
      )

      testEnvironment.spies.launchDarklyClient
        .spyFor('getFeatureFlagsCache')
        .mockReturnValue(claimFlowV2DefaultFlag)

      testEnvironment.spies.serviceController
        .spyFor('getRecoveryTimelineByService')
        .mockResolvedValue(responseBody)

      const app = buildApp()
      const response = await request(app)
        .get('/beta/services/svc-123/timeline')
        .set(requestHeaders)

      expect(response.status).toBe(200)
      expect(response.body).toEqual(responseBody)
      expect(
        testEnvironment.spies.serviceController.spyFor(
          'getRecoveryTimelineByService'
        )
      ).toHaveBeenCalledWith(
        'svc-123',
        expect.objectContaining({
          requestId: 'test-req-id',
          userId: 'test@example.com'
        }),
        undefined,
        undefined
      )
    })
  })

  describe('GET /beta/services/:serviceId', () => {
    it('returns 401 when the request is unauthenticated', async () => {
      authTestEnvironment.spies.launchDarklyClient
        .spyFor('getFeatureFlagsCache')
        .mockReturnValue(claimFlowV2DefaultFlag)

      const app = buildApp(authTestEnvironment, {
        expressCreateOptions: {
          preMiddlewares: [
            TestUtils.mockUserMiddleware({ isAuthenticated: false })
          ]
        }
      })

      const response = await request(app)
        .get('/beta/services/svc-123')
        .set(requestHeaders)

      expect(response.status).toBe(401)
      expect(
        authTestEnvironment.spies.serviceController.spyFor('getService')
      ).not.toHaveBeenCalled()
    })

    it('returns 404 when claim flow v2 is disabled', async () => {
      testEnvironment.spies.launchDarklyClient
        .spyFor('getFeatureFlagsCache')
        .mockReturnValue(claimFlowV1DefaultFlag)

      const app = buildApp()
      const response = await request(app)
        .get('/beta/services/svc-123')
        .set(requestHeaders)

      expect(response.status).toBe(404)
      expect(
        testEnvironment.spies.serviceController.spyFor('getService')
      ).not.toHaveBeenCalled()
    })

    it('calls getService with the service id and returns the response', async () => {
      const responseBody = createFixture(
        ServiceDomain.validators.ServiceGetResponseSchema
      )

      testEnvironment.spies.launchDarklyClient
        .spyFor('getFeatureFlagsCache')
        .mockReturnValue(claimFlowV2DefaultFlag)

      testEnvironment.spies.serviceController
        .spyFor('getService')
        .mockResolvedValue(responseBody)

      const app = buildApp()
      const response = await request(app)
        .get('/beta/services/svc-123')
        .set(requestHeaders)

      expect(response.status).toBe(200)
      expect(response.body).toEqual(responseBody)
      expect(
        testEnvironment.spies.serviceController.spyFor('getService')
      ).toHaveBeenCalledWith(
        'svc-123',
        'test-req-id',
        'test@example.com',
        undefined,
        undefined,
        undefined
      )
    })
  })
})
