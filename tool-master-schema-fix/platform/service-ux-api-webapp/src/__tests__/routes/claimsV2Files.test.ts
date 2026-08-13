import request from 'supertest'
import { NotFoundError } from '@/library-common-resources/errors/exceptions'
import { createFixture } from '@/library-common-resources/testing/utils'
import { ClaimsV2Domain } from '@/library-common-resources/validators/domains/ClaimsV2'
import { ServiceDomain } from '@/library-common-resources/validators/domains/Service'
import type { ClaimsV2Controller } from '@/src/controllers/ClaimsV2Controller'
import { TestUtils } from '@/src/lib/tests/TestUtils'

describe('claims v2 files routes', () => {
  const claimFlowV2DefaultFlag = {
    versions: [{ value: 2, enabled: true }],
    defaultVersion: 2
  }

  const testEnvironment = TestUtils.createTestEnvironment()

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
  })

  it('returns claim services for the requested claim id', async () => {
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
    testEnvironment.spies.claimsV2Controller
      .spyFor('getClaimServicesWithListParams')
      .mockResolvedValue(responseBody)

    const app = buildApp()
    const response = await request(app)
      .get('/beta/claims/claim-123/services')
      .query({
        type: 'offset',
        page: 1,
        size: 10,
        'filter[0]': 'payer.name:contains:Acme',
        'sort[0]': 'id:asc'
      })
      .set(requestHeaders)

    expect(response.status).toBe(200)
    expect(response.body).toEqual(responseBody)
    expect(
      testEnvironment.spies.claimsV2Controller.spyFor(
        'getClaimServicesWithListParams'
      )
    ).toHaveBeenCalledWith(
      'claim-123',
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
        sort: [['id', 'asc']]
      }),
      expect.objectContaining({
        requestId: 'test-req-id',
        userId: 'test@example.com'
      }),
      undefined
    )
  })

  it('returns claim files for the requested claim id', async () => {
    const responseBody = [
      {
        ...createFixture(ClaimsV2Domain.validators.ClaimsV2ClaimFileSchema),
        id: 'submission-edi',
        name: 'claim-123-initial-submission.edi',
        filename: 'claim-123-initial-submission.edi',
        type: 'EDI',
        url: '',
        dateUploaded: '2026-04-05T14:02:00.000Z',
        uploadedAt: '2026-04-05T14:02:00.000Z'
      }
    ] satisfies ClaimsV2Domain.ClaimsV2ClaimFilesGetResponse

    testEnvironment.spies.launchDarklyClient
      .spyFor('getFeatureFlagsCache')
      .mockReturnValue(claimFlowV2DefaultFlag)
    testEnvironment.spies.claimsV2Controller
      .spyFor('getClaimFiles')
      .mockResolvedValue(responseBody)

    const app = buildApp()
    const response = await request(app)
      .get('/beta/claims/claim-123/files')
      .set(requestHeaders)

    expect(response.status).toBe(200)
    expect(response.body).toEqual(responseBody)
    expect(
      testEnvironment.spies.claimsV2Controller.spyFor('getClaimFiles')
    ).toHaveBeenCalledWith(
      'claim-123',
      'test-req-id',
      'test@example.com',
      undefined
    )
  })

  it('streams the mocked claim file as an attachment', async () => {
    const responseBody = {
      filename: 'claim-123-initial-submission.edi',
      mimeType: 'text/plain; charset=utf-8',
      content: Buffer.from('mock-edi-content', 'utf-8')
    } satisfies Awaited<ReturnType<ClaimsV2Controller['downloadClaimFile']>>

    testEnvironment.spies.launchDarklyClient
      .spyFor('getFeatureFlagsCache')
      .mockReturnValue(claimFlowV2DefaultFlag)
    testEnvironment.spies.claimsV2Controller
      .spyFor('downloadClaimFile')
      .mockResolvedValue(responseBody)

    const app = buildApp()
    const response = await request(app)
      .get('/beta/claims/claim-123/files/submission-edi/download')
      .set(requestHeaders)

    expect(response.status).toBe(200)
    expect(response.headers['content-disposition']).toBe(
      'attachment; filename="claim-123-initial-submission.edi"'
    )
    expect(response.headers['content-type']).toContain('text/plain')
    expect(response.text).toBe('mock-edi-content')
    expect(
      testEnvironment.spies.claimsV2Controller.spyFor('downloadClaimFile')
    ).toHaveBeenCalledWith(
      'claim-123',
      'submission-edi',
      'test-req-id',
      'test@example.com',
      undefined
    )
  })

  it('returns 404 when claim files are requested for a missing claim', async () => {
    testEnvironment.spies.launchDarklyClient
      .spyFor('getFeatureFlagsCache')
      .mockReturnValue(claimFlowV2DefaultFlag)
    testEnvironment.spies.claimsV2Controller
      .spyFor('getClaimFiles')
      .mockRejectedValue(new NotFoundError('Claim not found'))

    const app = buildApp()
    const response = await request(app)
      .get('/beta/claims/missing-claim/files')
      .set(requestHeaders)

    expect(response.status).toBe(404)
  })
})
