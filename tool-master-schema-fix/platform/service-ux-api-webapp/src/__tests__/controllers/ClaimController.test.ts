import { NotFoundError } from '@/library-common-resources/errors/exceptions'
import { SearchResults } from '@/library-common-resources/utils/parsers/SearchResults'
import { ClaimDomain } from '@/library-common-resources/validators/domains/Claim'
import { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import { ListParamsSearchResults } from '@/library-common-resources/validators/domains/Common/entities/listParams/ListParamsSearchResults'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { TestUtils } from '@/src/lib/tests/TestUtils'

describe('ClaimController', () => {
  const { createFixture, createFixtures } = TestUtils
  const testEnvironment = TestUtils.createTestEnvironment()
  const controller = testEnvironment.claimController

  beforeEach(() => {
    testEnvironment.logger.level = 'silent'
    testEnvironment.mockClear()
    vi.clearAllMocks()
  })

  describe('claim lists', () => {
    const emptyResults = createFixture(
      CommonDomain.validators.EsSearchResultsSchema
    )
    emptyResults.hits.total.value = 0
    emptyResults.hits.total.relation = 'eq'
    emptyResults.hits.hits = []
    const userContext = {
      requestId: 'req-123',
      userId: 'user-123'
    } satisfies UserDomain.UserContext

    it('requests exact totals for the legacy claims list', async () => {
      const searchSpy = testEnvironment.spies.dataService
        .spyFor('searchDocuments')
        .mockResolvedValue(new SearchResults(emptyResults))

      await controller.getClaims(
        {
          organizationIds: ['org-1'],
          pageSize: 25
        } satisfies ClaimDomain.ClaimListRequest,
        userContext.requestId,
        userContext.userId
      )

      expect(searchSpy.mock.calls[0]?.[1]).toMatchObject({
        track_total_hits: true
      })
    })

    it('enables exact totals for the ListParams claims path', async () => {
      const listParams = ClaimDomain.validators.ClaimGetListParamsSchema.parse({
        type: 'offset',
        page: 1,
        size: 25
      })
      const searchSpy = testEnvironment.spies.dataService
        .spyFor('searchDocumentsByListParams')
        .mockResolvedValue(
          new ListParamsSearchResults(emptyResults, listParams)
        )

      await controller.getClaimsWithListParams(listParams, userContext)

      expect(searchSpy).toHaveBeenCalledWith(
        expect.any(String),
        listParams,
        userContext,
        { trackTotalHits: true }
      )
    })
  })

  describe('getClaim', () => {
    it('returns the canonical denial_code_items field with no camelCase duplicate', async () => {
      const requestId = 'req-123'
      const userId = 'user-123'
      const claim = {
        ...createFixture(ClaimDomain.validators.ClaimSchema),
        denialCodeItems: [
          {
            code: 'CO97',
            count: 1,
            description: 'Legacy camelCase item'
          }
        ],
        denial_code_items: [
          {
            code: 'CO16',
            count: 1,
            description: 'Missing authorization'
          },
          {
            code: 'M51',
            count: 1,
            description: 'Missing authorization'
          }
        ]
      }

      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValue({ properties: claim })

      const result = await controller.getClaim('claim-guid', requestId, userId)

      // Single canonical snake_case field flows through unchanged; there is no
      // duplicate camelCase `denialCodeItems` on the response (QA flagged that
      // duplication as a bug).
      expect(result.denial_code_items).toEqual([
        {
          code: 'CO16',
          count: 1,
          description: 'Missing authorization'
        },
        {
          code: 'M51',
          count: 1,
          description: 'Missing authorization'
        }
      ])
      expect(result).not.toHaveProperty('denialCodeItems')

      const responseResult =
        ClaimDomain.validators.ClaimGetResponseSchema.parse(result)
      expect(responseResult.denial_code_items).toEqual(result.denial_code_items)
      expect(responseResult).not.toHaveProperty('denialCodeItems')
      expect(
        testEnvironment.spies.dataService.spyFor('getDocument')
      ).toHaveBeenCalledWith('claims', 'claim-guid', requestId, userId)
    })

    it('fetches via an org-scoped search (not getDocument) when scope filters are provided', async () => {
      const claim = createFixture(ClaimDomain.validators.ClaimSchema)
      claim.id = 'business-claim-1'
      const scopeFilters = [{ terms: { organization_id: ['org-1'] } }]

      const getScopedSpy = testEnvironment.spies.dataService
        .spyFor('getScopedDocumentSource')
        .mockResolvedValue(claim)
      const getDocumentSpy =
        testEnvironment.spies.dataService.spyFor('getDocument')

      const result = await controller.getClaim(
        'claim-es-1',
        'req',
        'user',
        scopeFilters
      )

      expect(result.id).toBe('business-claim-1')
      expect(getScopedSpy).toHaveBeenCalledWith(
        'claims',
        'claim-es-1',
        scopeFilters,
        'req',
        'user'
      )
      expect(getDocumentSpy).not.toHaveBeenCalled()
    })

    it('throws NotFoundError when the claim is outside the org scope', async () => {
      testEnvironment.spies.dataService
        .spyFor('getScopedDocumentSource')
        .mockResolvedValue(null)
      // Unscoped existence probe finds the claim -> the miss is an org-scope miss.
      testEnvironment.spies.dataService
        .spyFor('searchRawDocuments')
        .mockResolvedValue(
          CommonDomain.validators.EsSearchResultsSchema.parse({
            hits: {
              total: { value: 1, relation: 'eq' },
              hits: [
                {
                  _id: 'claim-es-1',
                  _index: 'claims',
                  _score: null,
                  _source: {}
                }
              ]
            }
          })
        )

      const error = await controller
        .getClaim('claim-es-1', 'req', 'user', [
          { terms: { organization_id: ['org-1'] } }
        ])
        .catch((e: unknown) => e)

      expect(error).toBeInstanceOf(NotFoundError)
      expect((error as NotFoundError).reason).toBe('organization_scope')
    })

    it('throws a plain NotFoundError (no org-scope reason) when the claim does not exist at all', async () => {
      testEnvironment.spies.dataService
        .spyFor('getScopedDocumentSource')
        .mockResolvedValue(null)
      // Unscoped existence probe also finds nothing -> genuinely not found.
      testEnvironment.spies.dataService
        .spyFor('searchRawDocuments')
        .mockResolvedValue(
          CommonDomain.validators.EsSearchResultsSchema.parse({
            hits: { total: { value: 0, relation: 'eq' }, hits: [] }
          })
        )

      const error = await controller
        .getClaim('claim-es-1', 'req', 'user', [
          { terms: { organization_id: ['org-1'] } }
        ])
        .catch((e: unknown) => e)

      expect(error).toBeInstanceOf(NotFoundError)
      expect((error as NotFoundError).reason).toBeUndefined()
    })
  })

  describe('getClaimExecutionSteps', () => {
    const requestId = 'req-123'
    const userId = 'user-123'

    it('filters execution steps by execution id and source claim guid when available', async () => {
      const claim = createFixture(ClaimDomain.validators.ClaimSchema)
      claim.execution_id = 'exec-123'
      claim.source_claim_guid = 'source-claim-123'
      claim.organization_id = 'org-123'

      testEnvironment.spies.claimController
        .spyFor('getClaim')
        .mockResolvedValue(claim)

      const mockActivities = createFixtures(
        ClaimDomain.validators.ClaimExecutionsSteps.array()
      )
      const mockSearchResults = {
        parseHits: vi.fn().mockReturnValue(mockActivities)
      }

      testEnvironment.spies.dataService
        .spyFor('searchDocuments')
        .mockResolvedValue(mockSearchResults)

      await controller.getClaimExecutionSteps('claim-guid', requestId, userId)

      expect(
        testEnvironment.spies.dataService.spyFor('searchDocuments')
      ).toHaveBeenCalledWith(
        'execution_steps',
        {
          query: {
            bool: {
              should: [
                {
                  bool: {
                    must: [
                      {
                        term: {
                          execution_id: 'exec-123'
                        }
                      },
                      {
                        bool: {
                          should: [
                            {
                              term: {
                                organization_id: 'org-123'
                              }
                            },
                            {
                              term: {
                                'organization_id.keyword': 'org-123'
                              }
                            }
                          ],
                          minimum_should_match: 1
                        }
                      }
                    ]
                  }
                },
                {
                  bool: {
                    must: [
                      {
                        bool: {
                          should: [
                            {
                              term: {
                                'claim_id.keyword': 'source-claim-123'
                              }
                            },
                            {
                              term: {
                                claim_id: 'source-claim-123'
                              }
                            }
                          ],
                          minimum_should_match: 1
                        }
                      },
                      {
                        bool: {
                          should: [
                            {
                              term: {
                                organization_id: 'org-123'
                              }
                            },
                            {
                              term: {
                                'organization_id.keyword': 'org-123'
                              }
                            }
                          ],
                          minimum_should_match: 1
                        }
                      }
                    ]
                  }
                }
              ],
              minimum_should_match: 1
            }
          },
          sort: [
            {
              timestamp: {
                order: 'desc'
              }
            }
          ],
          size: 500
        },
        requestId,
        userId
      )
    })

    it('filters by claim source guid and organization id as legacy fallback', async () => {
      const claim = createFixture(ClaimDomain.validators.ClaimSchema)
      claim.execution_id = undefined
      claim.source_claim_guid = 'source-claim-123'
      claim.organization_id = 'org-123'

      testEnvironment.spies.claimController
        .spyFor('getClaim')
        .mockResolvedValue(claim)

      const mockSearchResults = {
        parseHits: vi
          .fn()
          .mockReturnValue(
            createFixtures(ClaimDomain.validators.ClaimExecutionsSteps.array())
          )
      }

      testEnvironment.spies.dataService
        .spyFor('searchDocuments')
        .mockResolvedValue(mockSearchResults)

      await controller.getClaimExecutionSteps('claim-guid', requestId, userId)

      expect(
        testEnvironment.spies.dataService.spyFor('searchDocuments')
      ).toHaveBeenCalledWith(
        'execution_steps',
        {
          query: {
            bool: {
              should: [
                {
                  bool: {
                    must: [
                      {
                        bool: {
                          should: [
                            {
                              term: {
                                'claim_id.keyword': 'source-claim-123'
                              }
                            },
                            {
                              term: {
                                claim_id: 'source-claim-123'
                              }
                            }
                          ],
                          minimum_should_match: 1
                        }
                      },
                      {
                        bool: {
                          should: [
                            {
                              term: {
                                organization_id: 'org-123'
                              }
                            },
                            {
                              term: {
                                'organization_id.keyword': 'org-123'
                              }
                            }
                          ],
                          minimum_should_match: 1
                        }
                      }
                    ]
                  }
                }
              ],
              minimum_should_match: 1
            }
          },
          sort: [
            {
              timestamp: {
                order: 'desc'
              }
            }
          ],
          size: 500
        },
        requestId,
        userId
      )
    })

    it('returns empty list and skips search when claim identifiers are missing', async () => {
      const claim = createFixture(ClaimDomain.validators.ClaimSchema)
      claim.execution_id = undefined
      claim.source_claim_guid = undefined

      testEnvironment.spies.claimController
        .spyFor('getClaim')
        .mockResolvedValue(claim)

      const result = await controller.getClaimExecutionSteps(
        'claim-guid',
        requestId,
        userId
      )

      expect(result).toEqual([])
      expect(
        testEnvironment.spies.dataService.spyFor('searchDocuments')
      ).not.toHaveBeenCalled()
    })
  })
})
