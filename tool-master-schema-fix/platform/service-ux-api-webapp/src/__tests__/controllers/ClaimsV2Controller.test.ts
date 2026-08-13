import { createFixture } from '@/library-common-resources/testing/utils'
import { ClaimDomain } from '@/library-common-resources/validators/domains/Claim'
import { ClaimsV2Domain } from '@/library-common-resources/validators/domains/ClaimsV2'
import { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import { ServiceDomain } from '@/library-common-resources/validators/domains/Service'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { createTestEnvironment } from '@/src/environment/createTestEnvironment'

describe('ClaimsV2Controller', () => {
  const testEnvironment = createTestEnvironment()
  const controller = testEnvironment.claimsV2Controller
  const userContext = {
    requestId: 'req-test',
    userId: 'user@test.com'
  } satisfies UserDomain.UserContext

  beforeEach(() => {
    testEnvironment.logger.level = 'silent'
    testEnvironment.mockClear()
    vi.clearAllMocks()

    // List endpoints expand an empty org selection to the user's accessible orgs.
    testEnvironment.spies.organizationsController
      .spyFor('getOrganizationList')
      .mockResolvedValue({
        docs: [
          {
            ...createFixture(OrganizationDomain.validators.OrganizationSchema),
            id: 'org-1',
            name: 'Org One'
          }
        ]
      })
  })

  describe('getClaimServicesWithListParams', () => {
    it('returns all services from the claim document', async () => {
      const listParams =
        ServiceDomain.validators.ServiceGetListParamsSchema.parse({
          type: 'offset',
          page: 1,
          size: 25
        })
      const claim = createFixture(ClaimDomain.validators.ClaimSchema)
      claim.id = 'business-claim-123'
      claim.patient.firstname = 'Jane'
      claim.patient.lastname = 'Doe'
      claim.provider.npi = '1225342397'
      claim.services = [
        {
          id: 'paid-service',
          dates: {
            start: '2026-06-01T00:00:00.000Z',
            end: '2026-06-01T00:00:00.000Z'
          },
          payment: {
            billed_amount: 100,
            allowed_amount: 80,
            paid_amount: 80,
            denied_amount: 0
          },
          diagnosis: [],
          procedure: {
            value: '11111',
            type: 'CPT',
            description: 'Paid procedure'
          },
          adjustments: []
        },
        {
          id: 'adjusted-service',
          dates: {
            start: '2026-06-02T00:00:00.000Z',
            end: '2026-06-02T00:00:00.000Z'
          },
          payment: {
            billed_amount: 200,
            allowed_amount: 125,
            paid_amount: 0,
            denied_amount: 0
          },
          diagnosis: [],
          procedure: {
            value: '22222',
            type: 'CPT',
            description: 'Adjusted procedure'
          },
          adjustments: [
            {
              nature: 'contractual',
              type: 'CARC',
              created_at: '2026-06-02T00:00:00.000Z',
              amount: 75,
              carc_code: 'CO45'
            }
          ]
        },
        {
          id: 'denied-service-1',
          dates: {
            start: '2026-06-03T00:00:00.000Z',
            end: '2026-06-03T00:00:00.000Z'
          },
          payment: {
            billed_amount: 300,
            allowed_amount: 0,
            paid_amount: 0,
            denied_amount: 300
          },
          diagnosis: [],
          procedure: {
            value: '33333',
            type: 'CPT',
            description: 'Denied procedure one'
          },
          adjustments: [
            {
              nature: 'denial',
              type: 'CARC',
              created_at: '2026-06-03T00:00:00.000Z',
              amount: 300,
              carc_code: 'CO96'
            }
          ]
        },
        {
          id: 'denied-service-2',
          dates: {
            start: '2026-06-04T00:00:00.000Z',
            end: '2026-06-04T00:00:00.000Z'
          },
          payment: {
            billed_amount: 400,
            allowed_amount: 0,
            paid_amount: 0,
            denied_amount: 400
          },
          diagnosis: [],
          procedure: {
            value: '44444',
            type: 'CPT',
            description: 'Denied procedure two'
          },
          adjustments: [
            {
              nature: 'denial',
              type: 'RARC',
              created_at: '2026-06-04T00:00:00.000Z',
              amount: 400,
              rarc_code: 'N130'
            }
          ]
        }
      ]

      testEnvironment.spies.claimController
        .spyFor('getClaim')
        .mockResolvedValue(claim)

      const response = await controller.getClaimServicesWithListParams(
        'claim-doc-123',
        listParams,
        userContext
      )

      expect(response.data.map(service => service.id)).toEqual([
        'paid-service',
        'adjusted-service',
        'denied-service-1',
        'denied-service-2'
      ])
      expect(response.metadata.pagination?.type).toBe('offset')
      if (response.metadata.pagination?.type !== 'offset') {
        throw new Error('Expected offset pagination metadata')
      }
      expect(response.metadata.pagination.total).toBe(4)
      expect(response.data[0]).toMatchObject({
        id: 'paid-service',
        claimId: 'business-claim-123',
        claimDocumentId: 'claim-doc-123',
        providerNpi: '1225342397',
        paidAmount: 80,
        deniedAmount: 0
      })
      expect(
        testEnvironment.spies.claimController.spyFor('getClaim')
      ).toHaveBeenCalledWith(
        'claim-doc-123',
        userContext.requestId,
        userContext.userId,
        expect.any(Array)
      )
    })

    // Regression: the claim-details Services tab showed no denial codes at all
    // (every card fell back to a bare "Denied"/"Adjusted" status tag and the
    // "View Services with Denial Codes" toggle matched nothing) because this
    // endpoint dropped the per-service `denial_code_items` ingest pre-aggregates
    // onto the claim document's embedded service lines.
    it('passes the ingest-computed per-service denial codes straight through', async () => {
      const listParams =
        ServiceDomain.validators.ServiceGetListParamsSchema.parse({
          type: 'offset',
          page: 1,
          size: 25
        })
      const claim = createFixture(ClaimDomain.validators.ClaimSchema)
      claim.id = 'business-claim-123'
      claim.services = [
        {
          id: 'denied-service',
          dates: {
            start: '2026-06-03T00:00:00.000Z',
            end: '2026-06-03T00:00:00.000Z'
          },
          payment: {
            billed_amount: 300,
            allowed_amount: 0,
            paid_amount: 0,
            denied_amount: 300
          },
          diagnosis: [],
          procedure: { value: '33333', type: 'CPT', description: 'Denied' },
          adjustments: [
            {
              nature: 'denial',
              type: 'CARC',
              created_at: '2026-06-03T00:00:00.000Z',
              amount: 300,
              carc_code: 'CO4'
            }
          ],
          denial_code_items: [
            {
              code: 'CO4',
              count: 1,
              description: 'Inconsistent with diagnosis'
            },
            { code: CommonDomain.UNKNOWN_DENIAL_CODE_SENTINEL, count: 1 }
          ]
        },
        {
          id: 'paid-service',
          dates: {
            start: '2026-06-01T00:00:00.000Z',
            end: '2026-06-01T00:00:00.000Z'
          },
          payment: {
            billed_amount: 100,
            allowed_amount: 80,
            paid_amount: 80,
            denied_amount: 0
          },
          diagnosis: [],
          procedure: { value: '11111', type: 'CPT', description: 'Paid' },
          // Ingest suppresses denial codes on paid lines, so the field is absent
          // even though the line carries a coded adjustment.
          adjustments: [
            {
              nature: 'contractual',
              type: 'CARC',
              created_at: '2026-06-01T00:00:00.000Z',
              amount: 20,
              carc_code: 'CO45'
            }
          ]
        }
      ]

      testEnvironment.spies.claimController
        .spyFor('getClaim')
        .mockResolvedValue(claim)

      const response = await controller.getClaimServicesWithListParams(
        'claim-doc-123',
        listParams,
        userContext
      )

      const denialCodesById = new Map(
        response.data.map(service => [service.id, service.denialCodeItems])
      )

      // Verbatim, including order and the `(unknown)` sentinel: aggregation is
      // owned by ingest and this endpoint must not re-sort or re-shape it.
      expect(denialCodesById.get('denied-service')).toEqual([
        { code: 'CO4', count: 1, description: 'Inconsistent with diagnosis' },
        { code: CommonDomain.UNKNOWN_DENIAL_CODE_SENTINEL, count: 1 }
      ])
      // No stored field => no codes. The endpoint must NOT re-derive them from
      // `adjustments`; a claim document missing the field needs the ingest
      // backfill, not a read-time fallback that could disagree with the grid.
      expect(denialCodesById.get('paid-service')).toBeUndefined()
    })
  })

  describe('getClaimFiles', () => {
    it('returns the claim x12_837 file when the claim has a recommendation payload', async () => {
      const claim = createFixture(ClaimDomain.validators.ClaimSchema)
      claim.id = 'claim-123'
      claim.recommendation = {
        created_at: '2026-06-09T09:37:12.000Z',
        x12_837: 'ISA*00*          *00*          *ZZ*SENDER*ZZ*RECEIVER*~'
      } satisfies NonNullable<ClaimDomain.Claim['recommendation']>

      testEnvironment.spies.claimController
        .spyFor('getClaim')
        .mockResolvedValue(claim)

      const result = await controller.getClaimFiles(
        'claim-123',
        'req-123',
        'user-123'
      )

      expect(result).toEqual(
        ClaimsV2Domain.validators.ClaimsV2ClaimFilesGetResponseSchema.parse([
          {
            id: 'x12_837',
            filename: 'Claim_claim-123.edi',
            type: 'EDI',
            uploadedAt: '2026-06-09T09:37:12.000Z'
          }
        ])
      )
      expect(
        testEnvironment.spies.claimController.spyFor('getClaim')
      ).toHaveBeenCalledWith(
        'claim-123',
        'req-123',
        'user-123',
        expect.any(Array)
      )
    })

    it('returns an empty file list when the claim has no x12_837 recommendation', async () => {
      const claim = createFixture(ClaimDomain.validators.ClaimSchema)
      claim.recommendation = undefined

      testEnvironment.spies.claimController
        .spyFor('getClaim')
        .mockResolvedValue(claim)

      await expect(
        controller.getClaimFiles('claim-123', 'req-123', 'user-123')
      ).resolves.toEqual([])
    })
  })

  describe('getClaimsWithListParams', () => {
    it('maps contract id and contract name onto the list item response', async () => {
      const claim = createFixture(ClaimDomain.validators.ClaimSchema)
      claim.id = 'claim-123'
      claim.contract_id = 'contract-456'
      claim.contract_name = 'Primary Contract'
      // denialCodeItems are pre-aggregated at ingest and stored on the claim
      // document; the list view reads that field directly (no read-time
      // aggregation), so it matches the denial-codes filter/facet which are
      // backed by the same stored denial_code_items.code keyword subfield.
      claim.denial_code_items = [
        {
          code: 'CO50',
          count: 2,
          description: 'These are non-covered services.'
        }
      ]
      claim.patient.firstname = 'Jane'
      claim.patient.lastname = 'Doe'
      claim.encounter.id = 'encounter-789'
      claim.appeal_deadline = '2026-06-30T00:00:00.000Z'

      const listParams =
        ClaimsV2Domain.validators.ClaimsV2GetListParamsSchema.parse({
          type: 'offset',
          page: 1,
          size: 25
        })

      const rawResults = CommonDomain.validators.EsSearchResultsSchema.parse({
        hits: {
          total: {
            value: 1,
            relation: 'eq'
          },
          hits: [
            {
              _id: 'claim-123',
              _index: 'claims',
              _score: 1,
              _source: claim
            }
          ]
        }
      })

      // ClaimsV2Service calls searchRawDocuments directly so it can inject the
      // nested denial codes query/aggregation before executing the search.
      testEnvironment.spies.dataService
        .spyFor('searchRawDocuments')
        .mockResolvedValue(rawResults)

      const response = await controller.getClaimsWithListParams(listParams, {
        requestId: 'req-123',
        userId: 'user-123'
      })

      expect(response.data[0]).toMatchObject({
        claimId: 'claim-123',
        contractId: 'contract-456',
        contractName: 'Primary Contract',
        denialCodeItems: [
          {
            code: 'CO50',
            count: 2,
            description: 'These are non-covered services.'
          }
        ]
      })
    })

    it('scopes the claims query to the accessible organizations when no selection is provided', async () => {
      const listParams =
        ClaimsV2Domain.validators.ClaimsV2GetListParamsSchema.parse({
          type: 'offset',
          page: 1,
          size: 25
        })

      const searchSpy = testEnvironment.spies.dataService
        .spyFor('searchRawDocuments')
        .mockResolvedValue(
          CommonDomain.validators.EsSearchResultsSchema.parse({
            hits: { total: { value: 0, relation: 'eq' }, hits: [] }
          })
        )

      await controller.getClaimsWithListParams(listParams, {
        requestId: 'req-123',
        userId: 'user-123'
      })

      // beforeEach mocks getOrganizationList -> ['org-1']: an empty selection
      // expands to the accessible orgs, excluding orphan records.
      const [, esQuery] = searchSpy.mock.calls[0]
      expect(esQuery.track_total_hits).toBe(true)
      expect(esQuery.query.bool.must).toEqual(
        expect.arrayContaining([{ terms: { organization_id: ['org-1'] } }])
      )
    })

    it('narrows the claims query to the selected organizations', async () => {
      const listParams =
        ClaimsV2Domain.validators.ClaimsV2GetListParamsSchema.parse({
          type: 'offset',
          page: 1,
          size: 25,
          organizationIds: ['org-7', 'org-9']
        })

      const searchSpy = testEnvironment.spies.dataService
        .spyFor('searchRawDocuments')
        .mockResolvedValue(
          CommonDomain.validators.EsSearchResultsSchema.parse({
            hits: { total: { value: 0, relation: 'eq' }, hits: [] }
          })
        )

      await controller.getClaimsWithListParams(listParams, {
        requestId: 'req-123',
        userId: 'user-123'
      })

      const [, esQuery] = searchSpy.mock.calls[0]
      expect(esQuery.query.bool.must).toEqual(
        expect.arrayContaining([
          { terms: { organization_id: ['org-7', 'org-9'] } }
        ])
      )
    })

    it('pins the claims query to a single org when orgId is provided', async () => {
      // Detail sub-resource lists (e.g. an encounter's claims) send orgId so a
      // business id that spans organizations can't pull in another org's claims.
      const listParams =
        ClaimsV2Domain.validators.ClaimsV2GetListParamsSchema.parse({
          type: 'offset',
          page: 1,
          size: 25,
          organizationIds: ['org-7', 'org-9'],
          orgId: 'org-7'
        })

      const searchSpy = testEnvironment.spies.dataService
        .spyFor('searchRawDocuments')
        .mockResolvedValue(
          CommonDomain.validators.EsSearchResultsSchema.parse({
            hits: { total: { value: 0, relation: 'eq' }, hits: [] }
          })
        )

      await controller.getClaimsWithListParams(listParams, {
        requestId: 'req-123',
        userId: 'user-123'
      })

      const [, esQuery] = searchSpy.mock.calls[0]
      // The picker access scope and the single-org pin are both ANDed into must.
      expect(esQuery.query.bool.must).toEqual(
        expect.arrayContaining([
          { terms: { organization_id: ['org-7', 'org-9'] } },
          { term: { organization_id: { value: 'org-7' } } }
        ])
      )
    })
  })

  describe('downloadClaimFile', () => {
    it('returns the claim EDI buffer from the claim controller', async () => {
      testEnvironment.spies.claimController
        .spyFor('getClaimEDIBuffer')
        .mockResolvedValue({
          filename: 'Claim_claim-123.edi',
          content: 'ISA*00*          *00*          *ZZ*SENDER*ZZ*RECEIVER*~',
          mimeType: 'application/edi-x12'
        })

      const result = await controller.downloadClaimFile(
        'claim-123',
        'x12_837',
        'req-123',
        'user-123'
      )

      expect(result.filename).toBe('Claim_claim-123.edi')
      expect(result.mimeType).toBe('application/edi-x12')
      expect(Buffer.from(result.content).toString('utf8')).toBe(
        'ISA*00*          *00*          *ZZ*SENDER*ZZ*RECEIVER*~'
      )
      expect(
        testEnvironment.spies.claimController.spyFor('getClaimEDIBuffer')
      ).toHaveBeenCalledWith(
        'claim-123',
        'req-123',
        'user-123',
        expect.any(Array)
      )
    })
  })
})
