import request from 'supertest'
import { createFixture } from '@/library-common-resources/testing/utils'
import { ClaimsV2Domain } from '@/library-common-resources/validators/domains/ClaimsV2'
import { EncounterDomain } from '@/library-common-resources/validators/domains/Encounter'
import { RecoveryTimelineDomain } from '@/library-common-resources/validators/domains/RecoveryTimeline'
import { TestUtils } from '@/src/lib/tests/TestUtils'

describe('encounter routes', () => {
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

  describe('GET /beta/encounters', () => {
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
        .get('/beta/encounters')
        .set(requestHeaders)

      expect(response.status).toBe(401)
      expect(response.body).toEqual({ error: 'Unauthorized' })
      expect(
        authTestEnvironment.spies.encounterController.spyFor(
          'getEncountersWithListParams'
        )
      ).not.toHaveBeenCalled()
    })

    it('returns 404 when claim flow v2 is disabled', async () => {
      testEnvironment.spies.launchDarklyClient
        .spyFor('getFeatureFlagsCache')
        .mockReturnValue(claimFlowV1DefaultFlag)

      const app = buildApp()
      const response = await request(app)
        .get('/beta/encounters')
        .set(requestHeaders)

      expect(response.status).toBe(404)
      expect(response.body).toEqual({ error: 'Not found' })
      expect(
        testEnvironment.spies.encounterController.spyFor(
          'getEncountersWithListParams'
        )
      ).not.toHaveBeenCalled()
    })

    it('calls getEncountersWithListParams and returns the response', async () => {
      const responseBody =
        EncounterDomain.validators.EncounterGetListResponseSchema.parse({
          data: [
            createFixture(EncounterDomain.validators.EncounterListItemSchema)
          ],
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
            sort: [['updated_at', 'asc']]
          }
        })

      testEnvironment.spies.launchDarklyClient
        .spyFor('getFeatureFlagsCache')
        .mockReturnValue(claimFlowV2DefaultFlag)
      testEnvironment.spies.encounterController
        .spyFor('getEncountersWithListParams')
        .mockResolvedValue(responseBody)

      const app = buildApp()
      const response = await request(app)
        .get('/beta/encounters')
        .query({
          type: 'offset',
          page: 1,
          size: 10,
          'sort[0]': 'updated_at:asc'
        })
        .set(requestHeaders)

      expect(response.status).toBe(200)
      expect(response.body).toEqual(responseBody)
      expect(
        testEnvironment.spies.encounterController.spyFor(
          'getEncountersWithListParams'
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

  describe('GET /beta/encounters/:encounterId', () => {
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
        .get('/beta/encounters/encounter-123')
        .set(requestHeaders)

      expect(response.status).toBe(401)
      expect(response.body).toEqual({ error: 'Unauthorized' })
      expect(
        authTestEnvironment.spies.encounterController.spyFor('getEncounter')
      ).not.toHaveBeenCalled()
    })

    it('returns 404 when claim flow v2 is disabled', async () => {
      testEnvironment.spies.launchDarklyClient
        .spyFor('getFeatureFlagsCache')
        .mockReturnValue(claimFlowV1DefaultFlag)

      const app = buildApp()
      const response = await request(app)
        .get('/beta/encounters/encounter-123')
        .set(requestHeaders)

      expect(response.status).toBe(404)
      expect(response.body).toEqual({ error: 'Not found' })
      expect(
        testEnvironment.spies.encounterController.spyFor('getEncounter')
      ).not.toHaveBeenCalled()
    })

    it('calls getEncounter with the encounter id and returns the response', async () => {
      const responseBody = createFixture(
        EncounterDomain.validators.EncounterGetResponseSchema
      )

      testEnvironment.spies.launchDarklyClient
        .spyFor('getFeatureFlagsCache')
        .mockReturnValue(claimFlowV2DefaultFlag)
      testEnvironment.spies.encounterController
        .spyFor('getEncounter')
        .mockResolvedValue(responseBody)

      const app = buildApp()
      const response = await request(app)
        .get('/beta/encounters/encounter-123')
        .set(requestHeaders)

      expect(response.status).toBe(200)
      expect(response.body).toEqual(responseBody)
      expect(
        testEnvironment.spies.encounterController.spyFor('getEncounter')
      ).toHaveBeenCalledWith(
        'encounter-123',
        'test-req-id',
        'test@example.com',
        undefined,
        undefined
      )
    })
  })

  describe('GET /beta/encounters/:encounterId/claims', () => {
    it('returns 401 when the request is unauthenticated', async () => {
      authTestEnvironment.spies.launchDarklyClient
        .spyFor('getFeatureFlagsCache')
        .mockReturnValue(claimFlowV2DefaultFlag)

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
        .get('/beta/encounters/encounter-123/claims')
        .set(requestHeaders)

      expect(response.status).toBe(401)
      expect(response.body).toEqual({ error: 'Unauthorized' })
      expect(
        authTestEnvironment.spies.claimsV2Controller.spyFor(
          'getClaimsForEncounterWithListParams'
        )
      ).not.toHaveBeenCalled()
    })

    it('returns 404 when claim flow v2 is disabled', async () => {
      testEnvironment.spies.launchDarklyClient
        .spyFor('getFeatureFlagsCache')
        .mockReturnValue(claimFlowV1DefaultFlag)

      const app = buildApp()
      const response = await request(app)
        .get('/beta/encounters/encounter-123/claims')
        .set(requestHeaders)

      expect(response.status).toBe(404)
      expect(response.body).toEqual({ error: 'Not found' })
      expect(
        testEnvironment.spies.claimsV2Controller.spyFor(
          'getClaimsForEncounterWithListParams'
        )
      ).not.toHaveBeenCalled()
    })

    it('passes encounter id and list params through to the claims controller', async () => {
      const responseBody =
        ClaimsV2Domain.validators.ClaimsV2GetListResponseSchema.parse({
          data: [
            createFixture(ClaimsV2Domain.validators.ClaimsV2ListItemSchema)
          ],
          metadata: {
            pagination: {
              type: 'offset',
              page: 1,
              size: 10,
              total: 1,
              totalPages: 1,
              hasMore: false
            },
            filter: [
              {
                field: 'payer.name',
                operator: 'contains',
                value: 'Acme'
              }
            ],
            filterOr: [],
            sort: [['sourceModifiedAt', 'desc']]
          }
        })

      testEnvironment.spies.launchDarklyClient
        .spyFor('getFeatureFlagsCache')
        .mockReturnValue(claimFlowV2DefaultFlag)
      testEnvironment.spies.claimsV2Controller
        .spyFor('getClaimsForEncounterWithListParams')
        .mockResolvedValue(responseBody)

      const app = buildApp()
      const response = await request(app)
        .get('/beta/encounters/encounter-123/claims')
        .query({
          type: 'offset',
          page: 1,
          size: 10,
          'filter[0]': 'payer.name:contains:Acme',
          'sort[0]': 'sourceModifiedAt:desc'
        })
        .set(requestHeaders)

      expect(response.status).toBe(200)
      expect(response.body).toEqual(responseBody)
      expect(
        testEnvironment.spies.claimsV2Controller.spyFor(
          'getClaimsForEncounterWithListParams'
        )
      ).toHaveBeenCalledWith(
        'encounter-123',
        expect.objectContaining({
          type: 'offset',
          page: 1,
          size: 10,
          filter: [
            {
              field: 'payer.name',
              operator: 'contains',
              value: 'Acme'
            }
          ],
          filterOr: [],
          sort: [['sourceModifiedAt', 'desc']]
        }),
        expect.objectContaining({
          requestId: 'test-req-id',
          userId: 'test@example.com'
        })
      )
    })
  })

  describe('GET /beta/encounters/:encounterId/timeline', () => {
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
        .get('/beta/encounters/enc-123/timeline')
        .set(requestHeaders)

      expect(response.status).toBe(401)
      expect(
        authTestEnvironment.spies.encounterController.spyFor(
          'getRecoveryTimelineByEncounter'
        )
      ).not.toHaveBeenCalled()
    })

    it('returns 404 when claim flow v2 is disabled', async () => {
      testEnvironment.spies.launchDarklyClient
        .spyFor('getFeatureFlagsCache')
        .mockReturnValue(claimFlowV1DefaultFlag)

      const app = buildApp()
      const response = await request(app)
        .get('/beta/encounters/enc-123/timeline')
        .set(requestHeaders)

      expect(response.status).toBe(404)
      expect(
        testEnvironment.spies.encounterController.spyFor(
          'getRecoveryTimelineByEncounter'
        )
      ).not.toHaveBeenCalled()
    })

    it('calls getRecoveryTimelineByEncounter with the encounter id and returns the response', async () => {
      const responseBody = createFixture(
        RecoveryTimelineDomain.validators.RecoveryTimelineResponseSchema
      )

      testEnvironment.spies.launchDarklyClient
        .spyFor('getFeatureFlagsCache')
        .mockReturnValue(claimFlowV2DefaultFlag)

      testEnvironment.spies.encounterController
        .spyFor('getRecoveryTimelineByEncounter')
        .mockResolvedValue(responseBody)

      const app = buildApp()
      const response = await request(app)
        .get('/beta/encounters/enc-123/timeline')
        .set(requestHeaders)

      expect(response.status).toBe(200)
      expect(response.body).toEqual(responseBody)
      expect(
        testEnvironment.spies.encounterController.spyFor(
          'getRecoveryTimelineByEncounter'
        )
      ).toHaveBeenCalledWith(
        'enc-123',
        expect.objectContaining({
          requestId: 'test-req-id',
          userId: 'test@example.com'
        }),
        undefined,
        undefined
      )
    })
  })
})
