import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createFixture } from '@/library-common-resources/testing/utils'
import { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import { createCleanupOrphanContractResourcesHandler } from '@/src/config/cronJobs/cleanupOrphanContractResourcesHandler'
import { TestUtils } from '@/src/lib/tests/TestUtils'

function createSearchHit(params: {
  id: string
  sort: Array<string | number | null>
  contractId?: string
  sourceId?: string | null
}): CommonDomain.EsHit {
  const hit = createFixture(CommonDomain.validators.EsHitSchema)

  hit._id = params.id
  hit.sort = params.sort

  if (params.sourceId === null) {
    delete hit._source.id
  } else {
    hit._source.id = params.sourceId ?? params.id
  }

  if (!params.contractId) {
    delete hit._source.contract_id

    return hit
  }

  hit._source.contract_id = params.contractId

  return hit
}

function createSearchResults(
  hits: CommonDomain.EsHit[]
): CommonDomain.EsSearchResults {
  const searchResults = createFixture(
    CommonDomain.validators.EsSearchResultsSchema
  )

  searchResults.hits.total.value = hits.length
  searchResults.hits.total.relation = 'eq'
  searchResults.hits.hits = hits

  return searchResults
}

function createBulkDeleteResponse(
  deleted: number,
  errors: unknown[] = []
): CommonDomain.ServiceAiDataDeleteBulkResponse {
  const response = createFixture(
    CommonDomain.validators.ServiceAiDataDeleteBulkResponseSchema
  )

  response.deleted = deleted
  response.errors = errors

  return response
}

describe('createCleanupOrphanContractResourcesHandler', () => {
  const testEnvironment = TestUtils.createTestEnvironment()

  beforeEach(() => {
    testEnvironment.mockClear()
    vi.clearAllMocks()
  })

  it('should log start and completion with no orphaned contract resources found', async () => {
    testEnvironment.spies.dataService
      .spyFor('searchRawDocuments')
      .mockResolvedValueOnce(
        createSearchResults([
          createSearchHit({
            id: 'contract-1',
            sort: [1]
          })
        ])
      )
      .mockResolvedValueOnce(createSearchResults([]))
      .mockResolvedValueOnce(createSearchResults([]))
      .mockResolvedValueOnce(createSearchResults([]))

    const handler = createCleanupOrphanContractResourcesHandler(testEnvironment)

    await handler()

    expect(testEnvironment.spies.logger.spyFor('info')).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Cleanup orphan contract resources job started',
        metadata: { jobId: 'cleanup-orphan-contract-resources' }
      })
    )

    expect(testEnvironment.spies.logger.spyFor('info')).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Cleanup orphan contract resources job completed',
        metadata: expect.objectContaining({
          jobId: 'cleanup-orphan-contract-resources',
          orphanCount: 0,
          deletedCount: 0
        })
      })
    )

    expect(
      testEnvironment.spies.dataService.spyFor('bulkDeleteDocuments')
    ).not.toHaveBeenCalled()
  })

  it('should identify and delete orphaned contract child resources across all child indices', async () => {
    testEnvironment.spies.dataService
      .spyFor('searchRawDocuments')
      .mockResolvedValueOnce(
        createSearchResults([
          createSearchHit({
            id: 'contract-live',
            sort: [1]
          })
        ])
      )
      .mockResolvedValueOnce(
        createSearchResults([
          createSearchHit({
            id: 'modifier-live',
            contractId: 'contract-live',
            sort: [2]
          }),
          createSearchHit({
            id: 'modifier-orphan',
            contractId: 'contract-missing',
            sort: [3]
          })
        ])
      )
      .mockResolvedValueOnce(
        createSearchResults([
          createSearchHit({
            id: 'charge-orphan',
            contractId: 'contract-missing',
            sort: [4]
          })
        ])
      )
      .mockResolvedValueOnce(
        createSearchResults([
          createSearchHit({
            id: 'provision-orphan',
            sort: [5]
          })
        ])
      )

    testEnvironment.spies.dataService
      .spyFor('bulkDeleteDocuments')
      .mockResolvedValueOnce(createBulkDeleteResponse(1))
      .mockResolvedValueOnce(createBulkDeleteResponse(1))
      .mockResolvedValueOnce(createBulkDeleteResponse(1))

    const handler = createCleanupOrphanContractResourcesHandler(testEnvironment)

    await handler()

    expect(
      testEnvironment.spies.dataService.spyFor('searchRawDocuments')
    ).toHaveBeenNthCalledWith(
      1,
      testEnvironment.appConfigEntity.getEsIndex('truepay_contracts'),
      expect.objectContaining({
        _source: ['id'],
        sort: [{ _doc: 'asc' }],
        size: 1000
      }),
      'cron-cleanup-orphan-contract-resources',
      'system',
      { populateSourceId: false }
    )

    expect(
      testEnvironment.spies.dataService.spyFor('bulkDeleteDocuments')
    ).toHaveBeenCalledTimes(3)

    expect(
      testEnvironment.spies.dataService.spyFor('bulkDeleteDocuments')
    ).toHaveBeenCalledWith(
      testEnvironment.appConfigEntity.getEsIndex('contract_modifiers'),
      { doc_ids: ['modifier-orphan'] },
      'cron-cleanup-orphan-contract-resources',
      'system'
    )

    expect(
      testEnvironment.spies.dataService.spyFor('bulkDeleteDocuments')
    ).toHaveBeenCalledWith(
      testEnvironment.appConfigEntity.getEsIndex('contract_standard_charges'),
      { doc_ids: ['charge-orphan'] },
      'cron-cleanup-orphan-contract-resources',
      'system'
    )

    expect(
      testEnvironment.spies.dataService.spyFor('bulkDeleteDocuments')
    ).toHaveBeenCalledWith(
      testEnvironment.appConfigEntity.getEsIndex('contract_provisions'),
      { doc_ids: ['provision-orphan'] },
      'cron-cleanup-orphan-contract-resources',
      'system'
    )

    expect(testEnvironment.spies.logger.spyFor('info')).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Cleanup orphan contract resources job completed',
        metadata: expect.objectContaining({
          jobId: 'cleanup-orphan-contract-resources',
          orphanCount: 3,
          deletedCount: 3
        })
      })
    )
  })

  it('should delete malformed contracts missing source id and clean up their child resources', async () => {
    testEnvironment.spies.dataService
      .spyFor('searchRawDocuments')
      .mockResolvedValueOnce(
        createSearchResults([
          createSearchHit({
            id: 'contract-live',
            sort: [1]
          }),
          createSearchHit({
            id: 'contract-malformed',
            sourceId: null,
            sort: [2]
          })
        ])
      )
      .mockResolvedValueOnce(
        createSearchResults([
          createSearchHit({
            id: 'modifier-live',
            contractId: 'contract-live',
            sort: [3]
          }),
          createSearchHit({
            id: 'modifier-orphan',
            contractId: 'contract-malformed',
            sort: [4]
          })
        ])
      )
      .mockResolvedValueOnce(createSearchResults([]))
      .mockResolvedValueOnce(createSearchResults([]))

    testEnvironment.spies.dataService
      .spyFor('bulkDeleteDocuments')
      .mockResolvedValueOnce(createBulkDeleteResponse(1))
      .mockResolvedValueOnce(createBulkDeleteResponse(1))

    const handler = createCleanupOrphanContractResourcesHandler(testEnvironment)

    await handler()

    expect(
      testEnvironment.spies.dataService.spyFor('searchRawDocuments')
    ).toHaveBeenNthCalledWith(
      1,
      testEnvironment.appConfigEntity.getEsIndex('truepay_contracts'),
      expect.objectContaining({
        _source: ['id'],
        sort: [{ _doc: 'asc' }],
        size: 1000
      }),
      'cron-cleanup-orphan-contract-resources',
      'system',
      { populateSourceId: false }
    )

    expect(
      testEnvironment.spies.dataService.spyFor('bulkDeleteDocuments')
    ).toHaveBeenCalledWith(
      testEnvironment.appConfigEntity.getEsIndex('truepay_contracts'),
      { doc_ids: ['contract-malformed'] },
      'cron-cleanup-orphan-contract-resources',
      'system'
    )

    expect(
      testEnvironment.spies.dataService.spyFor('bulkDeleteDocuments')
    ).toHaveBeenCalledWith(
      testEnvironment.appConfigEntity.getEsIndex('contract_modifiers'),
      { doc_ids: ['modifier-orphan'] },
      'cron-cleanup-orphan-contract-resources',
      'system'
    )

    expect(testEnvironment.spies.logger.spyFor('info')).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Cleanup orphan contract resources job completed',
        metadata: expect.objectContaining({
          malformedContractCount: 1,
          orphanCount: 2,
          deletedCount: 2
        })
      })
    )
  })

  it('should warn when bulk delete reports orphaned child resources that were not removed', async () => {
    testEnvironment.spies.dataService
      .spyFor('searchRawDocuments')
      .mockResolvedValueOnce(
        createSearchResults([
          createSearchHit({
            id: 'contract-live',
            sort: [1]
          })
        ])
      )
      .mockResolvedValueOnce(createSearchResults([]))
      .mockResolvedValueOnce(
        createSearchResults([
          createSearchHit({
            id: 'charge-orphan',
            contractId: 'contract-missing',
            sort: [2]
          })
        ])
      )
      .mockResolvedValueOnce(createSearchResults([]))

    testEnvironment.spies.dataService
      .spyFor('bulkDeleteDocuments')
      .mockResolvedValue(
        createBulkDeleteResponse(0, [
          {
            doc_id: 'charge-orphan',
            error: 'still failing'
          }
        ])
      )

    const handler = createCleanupOrphanContractResourcesHandler(testEnvironment)

    await handler()

    expect(testEnvironment.spies.logger.spyFor('warn')).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Failed to delete some orphan contract child resources',
        metadata: expect.objectContaining({
          jobId: 'cleanup-orphan-contract-resources',
          resourceType: 'standard_charges',
          failedDeletionCount: 1
        })
      })
    )
  })

  it('should normalize bulk delete errors that do not include a doc_id', async () => {
    testEnvironment.spies.dataService
      .spyFor('searchRawDocuments')
      .mockResolvedValueOnce(
        createSearchResults([
          createSearchHit({
            id: 'contract-live',
            sort: [1]
          })
        ])
      )
      .mockResolvedValueOnce(createSearchResults([]))
      .mockResolvedValueOnce(
        createSearchResults([
          createSearchHit({
            id: 'charge-orphan',
            contractId: 'contract-missing',
            sort: [2]
          })
        ])
      )
      .mockResolvedValueOnce(createSearchResults([]))

    testEnvironment.spies.dataService
      .spyFor('bulkDeleteDocuments')
      .mockResolvedValue(
        createBulkDeleteResponse(0, [
          'plain string failure',
          {
            id: 'charge-orphan',
            error: 'fallback id failure'
          }
        ])
      )

    const handler = createCleanupOrphanContractResourcesHandler(testEnvironment)

    await handler()

    expect(testEnvironment.spies.logger.spyFor('warn')).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Failed to delete some orphan contract child resources',
        metadata: expect.objectContaining({
          failedDeletions: [
            {
              id: 'unknown',
              error: 'Unknown error occurred'
            },
            {
              id: 'charge-orphan',
              error: 'fallback id failure'
            }
          ]
        })
      })
    )
  })

  it('should stop scanning when search_after does not advance', async () => {
    const repeatedContractHits = Array.from({ length: 1000 }, (_, index) =>
      createSearchHit({
        id: `contract-${index + 1}`,
        sort: [1000]
      })
    )

    testEnvironment.spies.dataService
      .spyFor('searchRawDocuments')
      .mockResolvedValueOnce(createSearchResults(repeatedContractHits))
      .mockResolvedValueOnce(createSearchResults(repeatedContractHits))
      .mockResolvedValueOnce(createSearchResults([]))
      .mockResolvedValueOnce(createSearchResults([]))
      .mockResolvedValueOnce(createSearchResults([]))

    const handler = createCleanupOrphanContractResourcesHandler(testEnvironment)

    await expect(handler()).rejects.toThrow(
      `Orphan contract resource scan did not advance for index ${testEnvironment.appConfigEntity.getEsIndex('truepay_contracts')}`
    )

    expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Cleanup orphan contract resources job failed',
        metadata: expect.objectContaining({
          jobId: 'cleanup-orphan-contract-resources',
          error: `Orphan contract resource scan did not advance for index ${testEnvironment.appConfigEntity.getEsIndex('truepay_contracts')}`
        })
      })
    )
  })

  it('should log and throw when one cleanup domain fails', async () => {
    testEnvironment.spies.dataService
      .spyFor('searchRawDocuments')
      .mockResolvedValueOnce(
        createSearchResults([
          createSearchHit({
            id: 'contract-live',
            sort: [1]
          })
        ])
      )
      .mockRejectedValueOnce(new Error('modifier scan failed'))
      .mockResolvedValueOnce(createSearchResults([]))
      .mockResolvedValueOnce(createSearchResults([]))

    const handler = createCleanupOrphanContractResourcesHandler(testEnvironment)

    await expect(handler()).rejects.toThrow(
      'One or more orphan contract resource cleanup domains failed; see logs for details'
    )

    expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Cleanup orphan contract resources domain failed',
        metadata: expect.objectContaining({
          jobId: 'cleanup-orphan-contract-resources',
          resourceType: 'modifiers',
          index:
            testEnvironment.appConfigEntity.getEsIndex('contract_modifiers'),
          error: 'modifier scan failed'
        })
      })
    )

    expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Cleanup orphan contract resources job failed',
        metadata: expect.objectContaining({
          jobId: 'cleanup-orphan-contract-resources',
          error:
            'One or more orphan contract resource cleanup domains failed; see logs for details'
        })
      })
    )

    expect(
      testEnvironment.spies.logger.spyFor('info')
    ).not.toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Cleanup orphan contract resources job completed'
      })
    )
  })
})
