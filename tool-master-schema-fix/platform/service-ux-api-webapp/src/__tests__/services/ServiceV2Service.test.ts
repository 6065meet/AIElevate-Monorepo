import { Schemas } from '@/library-common-resources/schemas'
import {
  createFixture,
  createFixtures
} from '@/library-common-resources/testing/utils'
import { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import { ServiceDomain } from '@/library-common-resources/validators/domains/Service'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { TestUtils } from '@/src/lib/tests/TestUtils'

describe('ServiceV2Service', () => {
  const testEnvironment = TestUtils.createTestEnvironment()
  const service = testEnvironment.serviceV2Service
  const userContext = {
    requestId: 'req-test',
    userId: 'user@test.com'
  } satisfies UserDomain.UserContext

  beforeEach(() => {
    testEnvironment.mockClear()
    vi.clearAllMocks()

    // List endpoints expand an empty org selection to the accessible orgs.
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

  describe('searchServicesWithListParams', () => {
    it('reads denialCodeItems from the pre-aggregated denial_code_items field', async () => {
      const svc = createFixture(Schemas.validators.claimServices)
      svc.id = 'svc-1'
      svc.updated_at = '2026-05-08T07:31:48.000Z'
      svc.source_modified_at = '2026-06-18T14:44:54.000Z'
      // Denial codes are pre-aggregated at ingest and stored on the service doc;
      // the read side surfaces them directly (no read-time aggregation).
      svc.denial_code_items = [
        { code: '97', count: 1 },
        { code: 'N130', count: 1 }
      ]

      const listParams =
        ServiceDomain.validators.ServiceGetListParamsSchema.parse({
          type: 'offset',
          page: 1,
          size: 25
        })

      const rawResults = CommonDomain.validators.EsSearchResultsSchema.parse({
        hits: {
          total: { value: 1, relation: 'eq' },
          hits: [
            {
              _id: 'svc-1',
              _index: 'claim_services',
              _score: 1,
              _source: svc
            }
          ]
        }
      })

      const searchSpy = testEnvironment.spies.dataService
        .spyFor('searchRawDocuments')
        .mockResolvedValue(rawResults)

      const response = await service.searchServicesWithListParams(
        listParams,
        userContext
      )

      const codes = (response.data[0]?.denialCodeItems ?? []).map(
        item => item.code
      )
      expect(codes).toContain('97')
      expect(codes).toContain('N130')
      expect(response.data[0]?.lastUpdated).toBe('2026-06-18T14:44:54.000Z')
      expect(searchSpy.mock.calls[0]?.[1]).toMatchObject({
        track_total_hits: true
      })
    })

    it('resolves the parent claim document _id onto each row (claimDocumentId)', async () => {
      const svc = createFixture(Schemas.validators.claimServices)
      svc.id = 'svc-1'
      svc.claim_id = '2413422' // business claim id (not the ES document _id)
      svc.encounter_id = 'enc-1'
      svc.organization_id = 'org-1'

      const listParams =
        ServiceDomain.validators.ServiceGetListParamsSchema.parse({
          type: 'offset',
          page: 1,
          size: 25
        })

      const serviceHits = CommonDomain.validators.EsSearchResultsSchema.parse({
        hits: {
          total: { value: 1, relation: 'eq' },
          hits: [
            {
              _id: 'svc-1',
              _index: 'claim_services',
              _score: 1,
              _source: svc
            }
          ]
        }
      })

      // The resolution query against the claims index maps the business claim id
      // to the parent claim document's _id.
      const claimHits = CommonDomain.validators.EsSearchResultsSchema.parse({
        hits: {
          total: { value: 1, relation: 'eq' },
          hits: [
            {
              _id: 'claim-doc-id-1',
              _index: 'claims',
              _score: 1,
              _source: { id: '2413422', organization_id: 'org-1' }
            }
          ]
        }
      })

      // The resolution query against the encounters index maps encounter_id to
      // the encounter's provider NPI (Provider NPI is display-only — claim_services
      // doesn't carry it).
      const encounterHits = CommonDomain.validators.EsSearchResultsSchema.parse(
        {
          hits: {
            total: { value: 1, relation: 'eq' },
            hits: [
              {
                _id: 'enc-doc-1',
                _index: 'claim_encounters',
                _score: 1,
                _source: { id: 'enc-1', provider: { npi: '1234567890' } }
              }
            ]
          }
        }
      )

      const searchRawSpy =
        testEnvironment.spies.dataService.spyFor('searchRawDocuments')
      searchRawSpy
        .mockResolvedValueOnce(serviceHits)
        .mockResolvedValueOnce(claimHits)
        .mockResolvedValueOnce(encounterHits)

      const response = await service.searchServicesWithListParams(
        listParams,
        userContext
      )

      expect(response.data[0]?.claimId).toBe('2413422')
      expect(response.data[0]?.claimDocumentId).toBe('claim-doc-id-1')
      expect(response.data[0]?.providerNpi).toBe('1234567890')

      // The second search resolves the business claim id within the service's
      // organization so reused claim ids cannot map to another org's document.
      const serialisedResolutionQuery = JSON.stringify(
        searchRawSpy.mock.calls[1]?.[1]
      )
      expect(serialisedResolutionQuery).toContain('"id":["2413422"]')
      expect(serialisedResolutionQuery).toContain('"value":"org-1"')
    })

    it('resolves reused business claim ids independently per organization', async () => {
      const firstService = createFixture(Schemas.validators.claimServices)
      firstService.id = 'svc-1'
      firstService.claim_id = 'CLAIM-SHARED'
      firstService.organization_id = 'org-1'
      firstService.encounter_id = 'enc-1'

      const secondService = createFixture(Schemas.validators.claimServices)
      secondService.id = 'svc-2'
      secondService.claim_id = 'CLAIM-SHARED'
      secondService.organization_id = 'org-2'
      secondService.encounter_id = 'enc-2'

      testEnvironment.spies.organizationsController
        .spyFor('getOrganizationList')
        .mockResolvedValue({
          docs: [
            {
              ...createFixture(
                OrganizationDomain.validators.OrganizationSchema
              ),
              id: 'org-1',
              name: 'Org One'
            },
            {
              ...createFixture(
                OrganizationDomain.validators.OrganizationSchema
              ),
              id: 'org-2',
              name: 'Org Two'
            }
          ]
        })

      const listParams =
        ServiceDomain.validators.ServiceGetListParamsSchema.parse({
          type: 'offset',
          page: 1,
          size: 25
        })

      const serviceHits = createFixture(
        CommonDomain.validators.EsSearchResultsSchema
      )
      const [firstServiceHit, secondServiceHit] = createFixtures(
        CommonDomain.validators.EsHitSchema,
        { count: 2 }
      )
      firstServiceHit._id = 'svc-doc-1'
      firstServiceHit._index = 'claim_services'
      firstServiceHit._source = firstService
      secondServiceHit._id = 'svc-doc-2'
      secondServiceHit._index = 'claim_services'
      secondServiceHit._source = secondService
      serviceHits.hits.total.value = 2
      serviceHits.hits.hits = [firstServiceHit, secondServiceHit]

      // Return the claim hits in the opposite order to prove mapping is based on
      // the composite identity rather than whichever duplicate Elasticsearch
      // happens to return first.
      const claimHits = createFixture(
        CommonDomain.validators.EsSearchResultsSchema
      )
      const [secondClaimHit, firstClaimHit] = createFixtures(
        CommonDomain.validators.EsHitSchema,
        { count: 2 }
      )
      const secondClaim = createFixture(Schemas.validators.claim)
      secondClaim.id = 'CLAIM-SHARED'
      secondClaim.organization_id = 'org-2'
      secondClaimHit._id = 'claim-doc-org-2'
      secondClaimHit._index = 'claims'
      secondClaimHit._source = secondClaim

      const firstClaim = createFixture(Schemas.validators.claim)
      firstClaim.id = 'CLAIM-SHARED'
      firstClaim.organization_id = 'org-1'
      firstClaimHit._id = 'claim-doc-org-1'
      firstClaimHit._index = 'claims'
      firstClaimHit._source = firstClaim
      claimHits.hits.total.value = 2
      claimHits.hits.hits = [secondClaimHit, firstClaimHit]

      const emptyEncounterHits = createFixture(
        CommonDomain.validators.EsSearchResultsSchema
      )
      emptyEncounterHits.hits.total.value = 0
      emptyEncounterHits.hits.hits = []

      const searchRawSpy =
        testEnvironment.spies.dataService.spyFor('searchRawDocuments')
      searchRawSpy
        .mockResolvedValueOnce(serviceHits)
        .mockResolvedValueOnce(claimHits)
        .mockResolvedValueOnce(emptyEncounterHits)

      const response = await service.searchServicesWithListParams(
        listParams,
        userContext
      )

      expect(response.data).toEqual([
        expect.objectContaining({
          id: 'svc-1',
          organizationId: 'org-1',
          claimDocumentId: 'claim-doc-org-1'
        }),
        expect.objectContaining({
          id: 'svc-2',
          organizationId: 'org-2',
          claimDocumentId: 'claim-doc-org-2'
        })
      ])

      const serialisedResolutionQuery = JSON.stringify(
        searchRawSpy.mock.calls[1]?.[1]
      )
      expect(serialisedResolutionQuery).toContain('"size":2')
      expect(serialisedResolutionQuery).toContain('"value":"org-1"')
      expect(serialisedResolutionQuery).toContain('"value":"org-2"')
    })

    it('pins the ES query to `listParams.orgId` (detail sub-resource narrowing)', async () => {
      // Detail sub-resource lists (e.g. the claim-details Services tab) pin the
      // query to the parent claim's own organization so a business `claim_id`
      // that collides across orgs cannot pull in another org's service rows.
      // Applied as an additional term filter on top of the picker scope.
      const listParams =
        ServiceDomain.validators.ServiceGetListParamsSchema.parse({
          type: 'offset',
          page: 1,
          size: 25,
          orgId: 'org-1'
        })

      const searchRawSpy = testEnvironment.spies.dataService
        .spyFor('searchRawDocuments')
        .mockResolvedValue(
          CommonDomain.validators.EsSearchResultsSchema.parse({
            hits: { total: { value: 0, relation: 'eq' }, hits: [] }
          })
        )

      await service.searchServicesWithListParams(listParams, userContext)

      // Scope filters are ANDed into `query.bool.must` by ListParamsToEsQuery.
      // Just assert the org-narrowing term is somewhere in the ES query; the
      // exact structural placement is the generic builder's contract.
      const serialisedQuery = JSON.stringify(searchRawSpy.mock.calls[0]?.[1])
      expect(serialisedQuery).toContain('"organization_id"')
      expect(serialisedQuery).toContain('"value":"org-1"')
    })
  })

  describe('getService', () => {
    it('includes service end and last updated in ambiguous service matches', async () => {
      const firstService = createFixture(Schemas.validators.claimServices)
      firstService.id = 'SVC-DUPLICATE'
      firstService.organization_id = 'org-1'
      firstService.dates.end = '2026-05-22T00:00:00.000Z'
      firstService.source_modified_at = '2026-06-18T14:44:54.000Z'

      const secondService = createFixture(Schemas.validators.claimServices)
      secondService.id = 'SVC-DUPLICATE'
      secondService.organization_id = 'org-2'
      secondService.dates.end = '2026-05-23T00:00:00.000Z'
      secondService.source_modified_at = '2026-06-19T14:44:54.000Z'

      testEnvironment.spies.organizationsController
        .spyFor('getOrganizationList')
        .mockResolvedValue({
          docs: [
            {
              ...createFixture(
                OrganizationDomain.validators.OrganizationSchema
              ),
              id: 'org-1',
              name: 'Org One'
            },
            {
              ...createFixture(
                OrganizationDomain.validators.OrganizationSchema
              ),
              id: 'org-2',
              name: 'Org Two'
            }
          ]
        })

      const rawResults = createFixture(
        CommonDomain.validators.EsSearchResultsSchema
      )
      rawResults.hits.total = { value: 2, relation: 'eq' }
      rawResults.hits.hits = [
        {
          _id: 'svc-doc-1',
          _index: 'claim_services',
          _score: 1,
          _source: firstService
        },
        {
          _id: 'svc-doc-2',
          _index: 'claim_services',
          _score: 1,
          _source: secondService
        }
      ]

      testEnvironment.spies.dataService
        .spyFor('searchRawDocuments')
        .mockResolvedValue(rawResults)

      const response = await service.getService(
        'SVC-DUPLICATE',
        userContext.requestId,
        userContext.userId
      )

      expect(response.matchType).toBe('ambiguous')
      if (response.matchType !== 'ambiguous') {
        throw new Error('Expected an ambiguous service response')
      }

      expect(response.matches[0]?.serviceEnd).toBe('2026-05-22T00:00:00.000Z')
      expect(response.matches[0]?.lastUpdated).toBe('2026-06-18T14:44:54.000Z')
      expect(response.matches[1]?.serviceEnd).toBe('2026-05-23T00:00:00.000Z')
      expect(response.matches[1]?.lastUpdated).toBe('2026-06-19T14:44:54.000Z')
    })

    it('falls back to the claim detail service when claim_services has no row', async () => {
      const emptyHits = CommonDomain.validators.EsSearchResultsSchema.parse({
        hits: {
          total: { value: 0, relation: 'eq' },
          hits: []
        }
      })
      const claim = createFixture(Schemas.validators.claim)
      claim.id = 'CLM-001'
      claim.organization_id = 'org-1'
      claim.updated_at = '2026-05-08T07:31:48.000Z'
      claim.source_modified_at = '2026-06-18T14:44:54.000Z'
      claim.encounter.id = 'ENC-001'
      claim.patient = {
        id: 'PAT-001',
        firstname: 'Jane',
        lastname: 'Doe'
      }
      claim.payer = { id: 'payer-1', name: 'Aetna' }
      claim.services = [
        {
          id: 'SVC-MISSING',
          dates: {
            start: '2026-02-15T00:00:00.000Z',
            end: '2026-02-15T00:00:00.000Z'
          },
          payment: {
            billed_amount: 75,
            allowed_amount: 0,
            paid_amount: 0,
            denied_amount: 75
          },
          diagnosis: [],
          procedure: {
            type: 'CPT',
            value: 'G0396',
            description: 'SBIRT Screen/interv, 15-30min'
          }
        }
      ]

      testEnvironment.spies.dataService
        .spyFor('searchRawDocuments')
        .mockResolvedValue(emptyHits)
      testEnvironment.spies.claimsV2Controller
        .spyFor('getClaim')
        .mockResolvedValue(claim)

      const response = await service.getService(
        'SVC-MISSING',
        userContext.requestId,
        userContext.userId,
        undefined,
        'org-1',
        'claim-doc-1'
      )

      expect(response.matchType).toBe('unique')
      if (response.matchType !== 'unique') {
        throw new Error('Expected a unique service response')
      }

      expect(response.id).toBe('SVC-MISSING')
      expect(response.claimId).toBe('CLM-001')
      expect(response.claimDocumentId).toBe('claim-doc-1')
      expect(response.organizationId).toBe('org-1')
      expect(response.procedureCode).toBe('G0396')
      expect(response.lastUpdated).toBe('2026-06-18T14:44:54.000Z')
    })
  })
})
