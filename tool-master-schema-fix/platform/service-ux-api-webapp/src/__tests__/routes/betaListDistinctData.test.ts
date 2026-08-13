import request from 'supertest'
import { ClaimsV2Domain } from '@/library-common-resources/validators/domains/ClaimsV2'
import { EncounterDomain } from '@/library-common-resources/validators/domains/Encounter'
import { ServiceDomain } from '@/library-common-resources/validators/domains/Service'
import { TestUtils } from '@/src/lib/tests/TestUtils'

const requestHeaders = {
  'x-request-id': 'test-req-id',
  'x-user-id': 'test@example.com'
}

const buildOffsetPagination = (total: number) => ({
  type: 'offset' as const,
  page: 1,
  size: total,
  total,
  totalPages: 1,
  hasMore: false
})

describe('beta list routes distinct data', () => {
  const claimFlowV2DefaultFlag = {
    versions: [{ value: 2, enabled: true }],
    defaultVersion: 2
  }
  const claimFlowV2EnabledButNotDefaultFlag = {
    versions: [
      { value: 1, enabled: true },
      { value: 2, enabled: true }
    ],
    defaultVersion: 1
  }

  const testEnvironment = TestUtils.createTestEnvironment()

  const buildApp = (
    environment = testEnvironment,
    options?: Parameters<typeof TestUtils.createTestApp>[1]
  ) => TestUtils.createTestApp(environment, options).expressApp

  beforeEach(() => {
    testEnvironment.mockClear()
    testEnvironment.spies.launchDarklyClient
      .spyFor('getFeatureFlagsCache')
      .mockReturnValue(claimFlowV2DefaultFlag)
  })

  it('passes distinct claim id requests through /beta/claims', async () => {
    const responseBody =
      ClaimsV2Domain.validators.ClaimsV2GetListResponseSchema.parse({
        data: [],
        distinctData: [{ id: 'claim-1' }, { id: 'claim-2' }],
        metadata: {
          pagination: buildOffsetPagination(2),
          sort: [['id', 'asc']],
          filter: [],
          filterOr: []
        }
      })

    testEnvironment.spies.claimsV2Controller
      .spyFor('getClaimsWithListParams')
      .mockResolvedValue(responseBody)

    const app = buildApp()
    const response = await request(app)
      .get('/beta/claims')
      .query({
        type: 'offset',
        page: 1,
        size: 25,
        distinctFields: 'id',
        'sort[0]': 'id:asc'
      })
      .set(requestHeaders)

    expect(response.status).toBe(200)
    expect(response.body).toEqual(responseBody)
    expect(
      testEnvironment.spies.claimsV2Controller.spyFor('getClaimsWithListParams')
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'offset',
        page: 1,
        size: 25,
        distinctFields: ['id'],
        sort: [['id', 'asc']],
        filter: [],
        filterOr: []
      }),
      expect.objectContaining({
        requestId: 'test-req-id',
        userId: 'test@example.com'
      })
    )
  })

  it('allows /beta/claims when claim flow version 2 is enabled but not default', async () => {
    testEnvironment.spies.launchDarklyClient
      .spyFor('getFeatureFlagsCache')
      .mockReturnValue(claimFlowV2EnabledButNotDefaultFlag)

    const responseBody =
      ClaimsV2Domain.validators.ClaimsV2GetListResponseSchema.parse({
        data: [],
        distinctData: [{ id: 'claim-1' }],
        metadata: {
          pagination: buildOffsetPagination(1),
          sort: [['id', 'asc']],
          filter: [],
          filterOr: []
        }
      })

    testEnvironment.spies.claimsV2Controller
      .spyFor('getClaimsWithListParams')
      .mockResolvedValue(responseBody)

    const app = buildApp()
    const response = await request(app)
      .get('/beta/claims')
      .query({
        type: 'offset',
        page: 1,
        size: 25,
        distinctFields: 'id',
        'sort[0]': 'id:asc'
      })
      .set(requestHeaders)

    expect(response.status).toBe(200)
    expect(
      testEnvironment.spies.claimsV2Controller.spyFor('getClaimsWithListParams')
    ).toHaveBeenCalled()
  })

  it('passes distinct encounter id requests through /beta/encounters', async () => {
    const responseBody =
      EncounterDomain.validators.EncounterGetListResponseSchema.parse({
        data: [],
        distinctData: [{ id: 'encounter-1' }, { id: 'encounter-2' }],
        metadata: {
          pagination: buildOffsetPagination(2),
          sort: [['id', 'asc']],
          filter: [],
          filterOr: []
        }
      })

    testEnvironment.spies.encounterController
      .spyFor('getEncountersWithListParams')
      .mockResolvedValue(responseBody)

    const app = buildApp()
    const response = await request(app)
      .get('/beta/encounters')
      .query({
        type: 'offset',
        page: 1,
        size: 25,
        distinctFields: 'id'
        // No explicit sort: id is not user-sortable so sort cannot be passed.
        // ListParamsToEsQuery internally injects id:asc into the ES query for
        // deterministic distinct aggregation; the controller receives no sort.
      })
      .set(requestHeaders)

    expect(response.status).toBe(200)
    expect(response.body).toEqual(responseBody)
    expect(
      testEnvironment.spies.encounterController.spyFor(
        'getEncountersWithListParams'
      )
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'offset',
        page: 1,
        size: 25,
        distinctFields: ['id'],
        filter: [],
        filterOr: []
      }),
      expect.objectContaining({
        requestId: 'test-req-id',
        userId: 'test@example.com'
      })
    )
  })

  it('passes distinct service id requests through /beta/services', async () => {
    const responseBody =
      ServiceDomain.validators.ServiceGetListResponseSchema.parse({
        data: [],
        distinctData: [{ id: 'service-1' }, { id: 'service-2' }],
        metadata: {
          pagination: buildOffsetPagination(2),
          sort: [['id', 'asc']],
          filter: [],
          filterOr: []
        }
      })

    testEnvironment.spies.serviceController
      .spyFor('getServicesWithListParams')
      .mockResolvedValue(responseBody)

    const app = buildApp()
    const response = await request(app)
      .get('/beta/services')
      .query({
        type: 'offset',
        page: 1,
        size: 25,
        distinctFields: 'id',
        'sort[0]': 'id:asc'
      })
      .set(requestHeaders)

    expect(response.status).toBe(200)
    expect(response.body).toEqual(responseBody)
    expect(
      testEnvironment.spies.serviceController.spyFor(
        'getServicesWithListParams'
      )
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'offset',
        page: 1,
        size: 25,
        distinctFields: ['id'],
        sort: [['id', 'asc']],
        filter: [],
        filterOr: []
      }),
      expect.objectContaining({
        requestId: 'test-req-id',
        userId: 'test@example.com'
      })
    )
  })

  it('allows /beta/services when claim flow version 2 is enabled but not default', async () => {
    testEnvironment.spies.launchDarklyClient
      .spyFor('getFeatureFlagsCache')
      .mockReturnValue(claimFlowV2EnabledButNotDefaultFlag)

    const responseBody =
      ServiceDomain.validators.ServiceGetListResponseSchema.parse({
        data: [],
        distinctData: [{ id: 'service-1' }],
        metadata: {
          pagination: buildOffsetPagination(1),
          sort: [['id', 'asc']],
          filter: [],
          filterOr: []
        }
      })

    testEnvironment.spies.serviceController
      .spyFor('getServicesWithListParams')
      .mockResolvedValue(responseBody)

    const app = buildApp()
    const response = await request(app)
      .get('/beta/services')
      .query({
        type: 'offset',
        page: 1,
        size: 25,
        distinctFields: 'id',
        'sort[0]': 'id:asc'
      })
      .set(requestHeaders)

    expect(response.status).toBe(200)
    expect(
      testEnvironment.spies.serviceController.spyFor(
        'getServicesWithListParams'
      )
    ).toHaveBeenCalled()
  })
})
