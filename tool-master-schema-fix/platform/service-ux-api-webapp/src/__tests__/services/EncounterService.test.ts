import { Schemas } from '@/library-common-resources/schemas'
import { createFixture } from '@/library-common-resources/testing/utils'
import { SearchResults } from '@/library-common-resources/utils/parsers/SearchResults'
import { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import { TestUtils } from '@/src/lib/tests/TestUtils'

describe('EncounterService', () => {
  const testEnvironment = TestUtils.createTestEnvironment()
  const service = testEnvironment.encounterService

  beforeEach(() => {
    testEnvironment.mockClear()
    vi.clearAllMocks()
  })

  describe('getEncounter', () => {
    it('includes last updated in ambiguous encounter matches', async () => {
      const firstEncounter = createFixture(Schemas.validators.claimEncounters)
      firstEncounter.id = 'ENC-DUPLICATE'
      firstEncounter.organization_id = 'org-1'
      firstEncounter.updated_at = '2026-06-18T14:44:54.000Z'

      const secondEncounter = createFixture(Schemas.validators.claimEncounters)
      secondEncounter.id = 'ENC-DUPLICATE'
      secondEncounter.organization_id = 'org-2'
      secondEncounter.updated_at = '2026-06-19T14:44:54.000Z'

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
          _id: 'enc-doc-1',
          _index: 'claim_encounters',
          _score: 1,
          _source: firstEncounter
        },
        {
          _id: 'enc-doc-2',
          _index: 'claim_encounters',
          _score: 1,
          _source: secondEncounter
        }
      ]

      testEnvironment.spies.dataService
        .spyFor('searchDocuments')
        .mockResolvedValue(new SearchResults(rawResults))

      const response = await service.getEncounter(
        'ENC-DUPLICATE',
        'req-test',
        'user@test.com'
      )

      expect(response.matchType).toBe('ambiguous')
      if (response.matchType !== 'ambiguous') {
        throw new Error('Expected an ambiguous encounter response')
      }

      expect(response.matches[0]?.lastUpdated).toBe('2026-06-18T14:44:54.000Z')
      expect(response.matches[1]?.lastUpdated).toBe('2026-06-19T14:44:54.000Z')
    })
  })
})
