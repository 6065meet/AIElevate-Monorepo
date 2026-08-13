import { Schemas } from '@/library-common-resources/schemas'
import { createFixture } from '@/library-common-resources/testing/utils'
import { SearchResults } from '@/library-common-resources/utils/parsers/SearchResults'
import { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import { ListParamsSearchResults } from '@/library-common-resources/validators/domains/Common/entities/listParams/ListParamsSearchResults'
import { EncounterDomain } from '@/library-common-resources/validators/domains/Encounter'
import { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import { RecoveryTimelineDomain } from '@/library-common-resources/validators/domains/RecoveryTimeline'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { createTestEnvironment } from '@/src/environment/createTestEnvironment'

const EMPTY_ES_RESULTS = CommonDomain.validators.EsSearchResultsSchema.parse({
  hits: {
    total: { value: 0, relation: 'eq' },
    hits: []
  }
})

describe('EncounterController', () => {
  const testEnvironment = createTestEnvironment()
  const controller = testEnvironment.encounterController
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

  // -------------------------------------------------------------------------

  describe('getEncountersWithListParams', () => {
    it('maps contract name and denial code items onto the list item response', async () => {
      const encounter = createFixture(Schemas.validators.claimEncounters)
      encounter.id = 'encounter-123'
      encounter.claim_id = 'claim-123'
      encounter.contract_id = 'contract-456'
      encounter.contract_name = 'Primary Contract'
      encounter.denial_code_items = [
        {
          code: 'CO50',
          count: 2,
          description: 'These are non-covered services.'
        }
      ]

      const listParams =
        EncounterDomain.validators.EncounterGetListParamsSchema.parse({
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
              _id: 'encounter-123',
              _index: 'claim_encounters',
              _score: 1,
              _source: encounter
            }
          ]
        }
      })

      testEnvironment.spies.dataService
        .spyFor('searchDocumentsByListParams')
        .mockResolvedValue(new ListParamsSearchResults(rawResults, listParams))

      const response = await controller.getEncountersWithListParams(
        listParams,
        userContext
      )

      expect(response.data[0]).toMatchObject({
        id: 'encounter-123',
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

    it('scopes the query to the accessible organizations when no selection is provided', async () => {
      const listParams =
        EncounterDomain.validators.EncounterGetListParamsSchema.parse({
          type: 'offset',
          page: 1,
          size: 25
        })

      const searchSpy = testEnvironment.spies.dataService
        .spyFor('searchDocumentsByListParams')
        .mockResolvedValue(
          new ListParamsSearchResults(EMPTY_ES_RESULTS, listParams)
        )

      await controller.getEncountersWithListParams(listParams, userContext)

      // beforeEach mocks getOrganizationList -> ['org-1'], so an empty selection
      // expands to the accessible orgs and excludes orphans.
      expect(searchSpy).toHaveBeenCalledWith(
        expect.any(String),
        listParams,
        userContext,
        {
          scopeFilters: [{ terms: { organization_id: ['org-1'] } }],
          trackTotalHits: true
        }
      )
    })

    it('narrows the query to the selected organizations', async () => {
      const listParams =
        EncounterDomain.validators.EncounterGetListParamsSchema.parse({
          type: 'offset',
          page: 1,
          size: 25,
          organizationIds: ['org-7', 'org-9']
        })

      const searchSpy = testEnvironment.spies.dataService
        .spyFor('searchDocumentsByListParams')
        .mockResolvedValue(
          new ListParamsSearchResults(EMPTY_ES_RESULTS, listParams)
        )

      await controller.getEncountersWithListParams(listParams, userContext)

      expect(searchSpy).toHaveBeenCalledWith(
        expect.any(String),
        listParams,
        userContext,
        {
          scopeFilters: [{ terms: { organization_id: ['org-7', 'org-9'] } }],
          trackTotalHits: true
        }
      )
    })

    it('builds denial-codes distinct options through the generic flat path', async () => {
      // denial_code_items is mapped as an ES object, so denial_code_items.code is a
      // flat keyword the generic composite distinct aggregation handles directly —
      // no nested denial-code aggregation, no searchRawDocuments special path.
      const listParams =
        EncounterDomain.validators.EncounterGetListParamsSchema.parse({
          type: 'offset',
          page: 1,
          size: 25,
          distinctFields: ['denial_code_items.code']
        })

      const rawResults = CommonDomain.validators.EsSearchResultsSchema.parse({
        hits: { total: { value: 0, relation: 'eq' }, hits: [] },
        aggregations: {
          distinct_values: {
            buckets: [
              { key: { 'denial_code_items.code': 'CO16' }, doc_count: 2 },
              { key: { 'denial_code_items.code': 'N4' }, doc_count: 1 }
            ]
          }
        }
      })

      const searchSpy = testEnvironment.spies.dataService
        .spyFor('searchDocumentsByListParams')
        .mockResolvedValue(new ListParamsSearchResults(rawResults, listParams))

      const response = await controller.getEncountersWithListParams(
        listParams,
        userContext
      )

      expect(response.distinctData).toEqual([
        { 'denial_code_items.code': 'CO16' },
        { 'denial_code_items.code': 'N4' }
      ])
      // Routed through the generic list path, not a denial-specific raw query.
      expect(searchSpy).toHaveBeenCalled()
    })
  })

  describe('getEncounter', () => {
    function buildEncounterSearchResults(
      denialCodeItems: Schemas.ClaimEncounters['denial_code_items']
    ) {
      const encounter = createFixture(Schemas.validators.claimEncounters)
      encounter.id = 'encounter-123'
      encounter.claim_id = 'claim-1'
      encounter.organization_id = 'org-1'
      encounter.denial_code_items = denialCodeItems

      return new SearchResults(
        CommonDomain.validators.EsSearchResultsSchema.parse({
          hits: {
            total: { value: 1, relation: 'eq' },
            hits: [
              {
                _id: 'encounter-123',
                _index: 'claim_encounters',
                _score: 1,
                _source: encounter
              }
            ]
          }
        })
      )
    }

    it('reads detail denial codes from the stored encounter denial_code_items field', async () => {
      // Ingest pre-aggregates the union across the encounter's claims (paid
      // services suppressed, '(unknown)' sentinel) onto the encounter document.
      // The detail reads that stored field directly — no read-time claims lookup —
      // so it stays in lockstep with the encounter-claims list.
      const searchSpy = testEnvironment.spies.dataService
        .spyFor('searchDocuments')
        .mockResolvedValueOnce(
          buildEncounterSearchResults([
            { code: 'CO16', count: 1, description: 'Missing authorization' },
            { code: 'CO50', count: 2, description: 'Non-covered services' }
          ])
        )

      const response = await controller.getEncounter(
        'encounter-123',
        userContext.requestId,
        userContext.userId,
        ['org-1']
      )

      if (response.matchType !== 'unique') {
        throw new Error('expected a unique encounter match')
      }

      expect(response.denialCodeItems).toEqual([
        { code: 'CO16', count: 1, description: 'Missing authorization' },
        { code: 'CO50', count: 2, description: 'Non-covered services' }
      ])
      expect(response).not.toHaveProperty('denialCodes')
      // Detail no longer fans out to the claims index: only the by-id encounter
      // lookup runs.
      expect(searchSpy).toHaveBeenCalledTimes(1)
    })
  })

  describe('getEncounter', () => {
    it('includes detail fields on ambiguous encounter matches', async () => {
      const encounterOne = createFixture(Schemas.validators.claimEncounters)
      encounterOne.id = '4596138'
      encounterOne.claim_id = 'claim-123'
      encounterOne.organization_id = 'org-1'
      encounterOne.provider.npi = '1225342397'
      encounterOne.service_totals.allowed_amount = 11.21
      encounterOne.contract_id = 'contract-123'
      encounterOne.contract_name = 'Primary Contract'
      encounterOne.appeal_deadline = '2025-03-07T00:00:00.000Z'
      encounterOne.denial_code_items = [
        {
          code: 'CO45',
          count: 1,
          description: 'Charge exceeds fee schedule'
        }
      ]

      const encounterTwo = createFixture(Schemas.validators.claimEncounters)
      encounterTwo.id = '4596138'
      encounterTwo.claim_id = 'claim-456'
      encounterTwo.organization_id = 'org-2'
      encounterTwo.provider.npi = '9876543210'
      encounterTwo.service_totals.allowed_amount = 22.42
      encounterTwo.contract_id = 'contract-456'
      encounterTwo.contract_name = 'Secondary Contract'
      encounterTwo.appeal_deadline = '2025-03-14T00:00:00.000Z'
      encounterTwo.denial_code_items = [
        {
          code: 'N130',
          count: 1,
          description: 'Consult plan benefit documents'
        }
      ]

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

      testEnvironment.spies.dataService
        .spyFor('searchDocuments')
        .mockResolvedValue({
          parseHits: vi.fn().mockReturnValue([encounterOne, encounterTwo])
        })

      const response = await controller.getEncounter(
        '4596138',
        userContext.requestId,
        userContext.userId
      )

      expect(response.matchType).toBe('ambiguous')
      if (response.matchType !== 'ambiguous') {
        throw new Error('Expected ambiguous encounter response')
      }

      expect(response.matches[0]).toMatchObject({
        id: '4596138',
        claimId: 'claim-123',
        providerNpi: '1225342397',
        allowedAmount: 11.21,
        contractId: 'contract-123',
        contractName: 'Primary Contract',
        appealDeadline: '2025-03-07T00:00:00.000Z',
        denialCodeItems: [
          {
            code: 'CO45',
            count: 1,
            description: 'Charge exceeds fee schedule'
          }
        ],
        organizationId: 'org-1',
        organizationName: 'Org One'
      })
    })
  })

  describe('getRecoveryTimelineByEncounter', () => {
    it('calls getServicesForEncounter and buildTimeline and returns the result', async () => {
      const services = [
        createFixture(RecoveryTimelineDomain.validators.ClaimServiceHitSchema)
      ]
      const claimEsIdMap = new Map([['clm-1', 'es-clm-1']])
      const timeline = createFixture(
        RecoveryTimelineDomain.validators.RecoveryTimelineResponseSchema
      )

      testEnvironment.spies.recoveryTimelineService
        .spyFor('getServicesForEncounter')
        .mockResolvedValue(services)
      testEnvironment.spies.recoveryTimelineService
        .spyFor('resolveClaimEsIdMap')
        .mockResolvedValue(claimEsIdMap)
      testEnvironment.spies.recoveryTimelineService
        .spyFor('buildTimeline')
        .mockReturnValue(timeline)

      const result = await controller.getRecoveryTimelineByEncounter(
        'enc-1',
        userContext
      )

      expect(result).toBe(timeline)
      expect(
        testEnvironment.spies.recoveryTimelineService.spyFor(
          'getServicesForEncounter'
        )
      ).toHaveBeenCalledWith('enc-1', userContext, undefined, undefined)
      expect(
        testEnvironment.spies.recoveryTimelineService.spyFor(
          'resolveClaimEsIdMap'
        )
      ).toHaveBeenCalledWith(services, userContext, undefined, undefined)
      expect(
        testEnvironment.spies.recoveryTimelineService.spyFor('buildTimeline')
      ).toHaveBeenCalledWith(services, claimEsIdMap)
    })
  })
})
