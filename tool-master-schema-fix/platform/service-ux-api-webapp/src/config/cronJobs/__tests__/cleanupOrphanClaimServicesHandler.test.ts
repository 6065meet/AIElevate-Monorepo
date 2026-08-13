import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createFixture } from '@/library-common-resources/testing/utils'
import { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import { createCleanupOrphanClaimServicesHandler } from '@/src/config/cronJobs/cleanupOrphanClaimServicesHandler'
import { TestUtils } from '@/src/lib/tests/TestUtils'

function buildSearchResults(
  hits: CommonDomain.EsHit[]
): CommonDomain.EsSearchResults {
  const result = createFixture(CommonDomain.validators.EsSearchResultsSchema)

  result.hits.total.value = hits.length
  result.hits.total.relation = 'eq'
  result.hits.hits = hits

  return result
}

function buildSearchHit(
  id: string,
  source: Record<string, unknown>,
  sort: Array<string | number | null> = [1]
): CommonDomain.EsHit {
  const hit = createFixture(CommonDomain.validators.EsHitSchema)

  hit._id = id
  hit._source = source
  hit.sort = sort

  return hit
}

describe('createCleanupOrphanClaimServicesHandler', () => {
  const testEnvironment = TestUtils.createTestEnvironment()

  beforeEach(() => {
    testEnvironment.mockClear()
    vi.clearAllMocks()
  })

  it('logs start and completion with no orphaned service lines found', async () => {
    testEnvironment.spies.dataService
      .spyFor('searchRawDocuments')
      .mockResolvedValueOnce(
        buildSearchResults([buildSearchHit('claim-1', { id: 'claim-1' })])
      )
      .mockResolvedValueOnce(buildSearchResults([buildSearchHit('org-1', {})]))
      .mockResolvedValueOnce(
        buildSearchResults([
          buildSearchHit('svc-1', {
            claim_id: 'claim-1',
            organization_id: 'org-1'
          })
        ])
      )

    const handler = createCleanupOrphanClaimServicesHandler(testEnvironment)

    await handler()

    expect(testEnvironment.spies.logger.spyFor('info')).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Cleanup orphan claim services job started',
        metadata: { jobId: 'cleanup-orphan-claim-services' }
      })
    )

    expect(testEnvironment.spies.logger.spyFor('info')).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Cleanup orphan claim services job completed',
        metadata: expect.objectContaining({
          jobId: 'cleanup-orphan-claim-services',
          orphanCount: 0,
          claimOrphanCount: 0,
          organizationOrphanCount: 0,
          bothOrphanCount: 0,
          deletedCount: 0
        })
      })
    )

    expect(
      testEnvironment.spies.dataService.spyFor('bulkDeleteDocuments')
    ).not.toHaveBeenCalled()
  })

  it('identifies and deletes orphan service lines via paginated scans', async () => {
    testEnvironment.spies.dataService
      .spyFor('searchRawDocuments')
      .mockResolvedValueOnce(
        buildSearchResults([
          buildSearchHit('claim-1', {
            id: 'claim-1',
            source_claim_guid: 'source-guid-1'
          })
        ])
      )
      .mockResolvedValueOnce(buildSearchResults([buildSearchHit('org-1', {})]))
      .mockResolvedValueOnce(
        buildSearchResults([
          buildSearchHit('svc-valid', {
            claim_id: 'claim-1',
            organization_id: 'org-1'
          }),
          buildSearchHit('svc-orphan-1', {
            claim_id: 'missing-claim',
            organization_id: 'org-1'
          }),
          buildSearchHit('svc-orphan-2', {
            claim_id: '',
            organization_id: 'org-1'
          }),
          buildSearchHit('svc-orphan-3', {
            claim_id: 'claim-1',
            organization_id: 'missing-org'
          }),
          buildSearchHit('svc-orphan-4', {
            claim_id: '',
            organization_id: ''
          })
        ])
      )

    testEnvironment.spies.dataService
      .spyFor('bulkDeleteDocuments')
      .mockResolvedValue({
        deleted: 4,
        errors: []
      })

    const handler = createCleanupOrphanClaimServicesHandler(testEnvironment)

    await handler()

    expect(
      testEnvironment.spies.dataService.spyFor('searchRawDocuments')
    ).toHaveBeenCalledTimes(3)

    expect(
      testEnvironment.spies.dataService.spyFor('searchRawDocuments')
    ).toHaveBeenNthCalledWith(
      1,
      testEnvironment.appConfigEntity.getEsIndex('claims'),
      expect.objectContaining({
        _source: ['id', 'source_claim_guid'],
        sort: [{ _doc: 'asc' }],
        size: 1000
      }),
      'cron-cleanup-orphan-claim-services',
      'system'
    )

    expect(
      testEnvironment.spies.dataService.spyFor('searchRawDocuments')
    ).toHaveBeenNthCalledWith(
      2,
      testEnvironment.appConfigEntity.getEsIndex('organizations'),
      expect.objectContaining({
        _source: ['id'],
        sort: [{ _doc: 'asc' }],
        size: 1000
      }),
      'cron-cleanup-orphan-claim-services',
      'system'
    )

    expect(
      testEnvironment.spies.dataService.spyFor('searchRawDocuments')
    ).toHaveBeenNthCalledWith(
      3,
      testEnvironment.appConfigEntity.getEsIndex('claim_services'),
      expect.objectContaining({
        _source: ['claim_id', 'organization_id'],
        sort: [{ _doc: 'asc' }],
        size: 1000
      }),
      'cron-cleanup-orphan-claim-services',
      'system'
    )

    expect(
      testEnvironment.spies.dataService.spyFor('bulkDeleteDocuments')
    ).toHaveBeenCalledWith(
      testEnvironment.appConfigEntity.getEsIndex('claim_services'),
      {
        doc_ids: [
          'svc-orphan-1',
          'svc-orphan-2',
          'svc-orphan-3',
          'svc-orphan-4'
        ]
      },
      'cron-cleanup-orphan-claim-services',
      'system'
    )

    expect(testEnvironment.spies.logger.spyFor('info')).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Cleanup orphan claim services job completed',
        metadata: expect.objectContaining({
          jobId: 'cleanup-orphan-claim-services',
          orphanCount: 4,
          claimOrphanCount: 3,
          organizationOrphanCount: 2,
          bothOrphanCount: 1,
          deletedCount: 4
        })
      })
    )
  })

  it('fails closed without deleting when the claim scan returns no identifiers', async () => {
    testEnvironment.spies.dataService
      .spyFor('searchRawDocuments')
      .mockResolvedValueOnce(buildSearchResults([]))

    const handler = createCleanupOrphanClaimServicesHandler(testEnvironment)

    await expect(handler()).rejects.toThrow(
      'claim reference scan returned 0 identifiers'
    )

    expect(
      testEnvironment.spies.dataService.spyFor('bulkDeleteDocuments')
    ).not.toHaveBeenCalled()
  })

  it('fails closed without deleting when the organization scan returns no identifiers', async () => {
    testEnvironment.spies.dataService
      .spyFor('searchRawDocuments')
      .mockResolvedValueOnce(
        buildSearchResults([buildSearchHit('claim-1', { id: 'claim-1' })])
      )
      .mockResolvedValueOnce(buildSearchResults([]))

    const handler = createCleanupOrphanClaimServicesHandler(testEnvironment)

    await expect(handler()).rejects.toThrow(
      'organization reference scan returned 0 identifiers'
    )

    expect(
      testEnvironment.spies.dataService.spyFor('bulkDeleteDocuments')
    ).not.toHaveBeenCalled()
  })
})
