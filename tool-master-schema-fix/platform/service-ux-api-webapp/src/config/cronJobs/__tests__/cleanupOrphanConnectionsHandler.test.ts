import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { InternalServerError } from '@/library-common-resources/errors/exceptions'
import { createCleanupOrphanConnectionsHandler } from '@/src/config/cronJobs/cleanupOrphanConnectionsHandler'
import { TestUtils } from '@/src/lib/tests/TestUtils'

interface RawHit {
  _source?: Record<string, unknown>
  _id?: string
  sort?: unknown[]
}

describe('createCleanupOrphanConnectionsHandler', () => {
  const testEnvironment = TestUtils.createTestEnvironment()

  beforeEach(() => {
    testEnvironment.mockClear()
    vi.clearAllMocks()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  /**
   * Routes the shared `searchRawDocuments` spy to the correct dataset based on
   * the query shape, so tests do not depend on the exact call ordering between
   * the organization scan, the connection scan, and the pre-delete live
   * re-check (which are interleaved as delete batches flush).
   *
   * - organization scan: `_source` of ['connection_id', 'connection_ids'], no
   *   top-level `query`
   * - connection scan: `_source` that includes the connection 'id' field
   * - live re-check: a top-level bool `query` over candidate ids
   */
  function routeSearch({
    orgPages = [[]],
    connectionPages = [[]],
    liveReferencedIds = []
  }: {
    orgPages?: RawHit[][]
    connectionPages?: RawHit[][]
    liveReferencedIds?: string[]
  }) {
    let orgIndex = 0
    let connectionIndex = 0

    testEnvironment.spies.dataService
      .spyFor('searchRawDocuments')
      .mockImplementation(async (_index: string, query: any) => {
        if (query?.query?.bool?.should) {
          const candidateIds: string[] =
            query.query.bool.should[0]?.terms?.connection_id ?? []
          const referenced = candidateIds.filter(id =>
            liveReferencedIds.includes(id)
          )
          return {
            hits: {
              hits: referenced.map(id => ({
                _source: { connection_ids: [id] }
              }))
            }
          }
        }

        if (Array.isArray(query?._source) && query._source.includes('id')) {
          const page = connectionPages[connectionIndex] ?? []
          connectionIndex += 1
          return { hits: { hits: page } }
        }

        const page = orgPages[orgIndex] ?? []
        orgIndex += 1
        return { hits: { hits: page } }
      })
  }

  /**
   * Success Scenarios
   */

  it('should log start and completion with no orphans found', async () => {
    const conn1Id = 'conn-1'
    const conn2Id = 'conn-2'

    routeSearch({
      orgPages: [
        [
          {
            _source: { connection_id: conn1Id, connection_ids: [conn2Id] },
            sort: [1]
          }
        ]
      ],
      connectionPages: [
        [{ _source: { id: conn2Id, type: 'sql' }, _id: conn2Id, sort: [2] }]
      ]
    })

    const handler = createCleanupOrphanConnectionsHandler(testEnvironment)

    await handler()

    expect(testEnvironment.spies.logger.spyFor('info')).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Cleanup orphan connections job started',
        metadata: { jobId: 'cleanup-orphan-connections' }
      })
    )

    expect(testEnvironment.spies.logger.spyFor('info')).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Cleanup orphan connections job completed',
        metadata: expect.objectContaining({
          jobId: 'cleanup-orphan-connections',
          orphanCount: 0,
          deletedCount: 0
        })
      })
    )

    expect(
      testEnvironment.spies.dataService.spyFor('bulkDeleteDocuments')
    ).not.toHaveBeenCalled()
  })

  it('should identify and delete orphan connections via paginated scans', async () => {
    const referencedConnId = 'conn-ref'
    const orphanConn1Id = 'conn-orphan-1'
    const orphanConn2Id = 'conn-orphan-2'

    routeSearch({
      orgPages: [
        [{ _source: { connection_ids: [referencedConnId] }, sort: [1] }]
      ],
      connectionPages: [
        [
          {
            _source: { id: referencedConnId, type: 'sql' },
            _id: referencedConnId,
            sort: [2]
          },
          {
            _source: { id: orphanConn1Id, type: 'sql' },
            _id: orphanConn1Id,
            sort: [3]
          },
          {
            _source: { id: orphanConn2Id, type: 'smb' },
            _id: orphanConn2Id,
            sort: [4]
          }
        ]
      ],
      liveReferencedIds: []
    })

    testEnvironment.spies.dataService
      .spyFor('bulkDeleteDocuments')
      .mockResolvedValue({ deleted: 2, errors: [] })

    const handler = createCleanupOrphanConnectionsHandler(testEnvironment)

    await handler()

    expect(
      testEnvironment.spies.dataService.spyFor('searchRawDocuments')
    ).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        _source: ['connection_id', 'connection_ids'],
        sort: [{ _doc: 'asc' }],
        size: 1000
      }),
      'cron-cleanup-orphan-connections',
      'system'
    )

    expect(
      testEnvironment.spies.dataService.spyFor('searchRawDocuments')
    ).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        _source: ['id', 'type', 'created_at', 'updated_at'],
        sort: [{ _doc: 'asc' }],
        size: 1000
      }),
      'cron-cleanup-orphan-connections',
      'system'
    )

    expect(
      testEnvironment.spies.dataService.spyFor('bulkDeleteDocuments')
    ).toHaveBeenCalledWith(
      expect.anything(),
      { doc_ids: [orphanConn1Id, orphanConn2Id] },
      'cron-cleanup-orphan-connections',
      'system'
    )

    expect(testEnvironment.spies.logger.spyFor('info')).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Deleting orphan connections',
        metadata: expect.objectContaining({
          orphanCount: 2,
          batchCount: 1,
          connectionIds: [orphanConn1Id, orphanConn2Id]
        })
      })
    )

    // The exact deleted ids are recorded in the completion summary for
    // post-incident tracing.
    expect(testEnvironment.spies.logger.spyFor('info')).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Cleanup orphan connections job completed',
        metadata: expect.objectContaining({
          deletedConnectionIds: [orphanConn1Id, orphanConn2Id]
        })
      })
    )
  })

  /**
   * Safety Scenarios
   */

  it('should skip deletion entirely when no organizations reference any connection', async () => {
    routeSearch({
      orgPages: [[]],
      connectionPages: [
        [
          {
            _source: { id: 'conn-orphan-1', type: 'sql' },
            _id: 'conn-orphan-1',
            sort: [1]
          }
        ]
      ]
    })

    const handler = createCleanupOrphanConnectionsHandler(testEnvironment)

    await handler()

    expect(testEnvironment.spies.logger.spyFor('warn')).toHaveBeenCalledWith(
      expect.objectContaining({
        message:
          'Skipping orphan connection deletion because no referenced connections were found'
      })
    )

    expect(
      testEnvironment.spies.dataService.spyFor('bulkDeleteDocuments')
    ).not.toHaveBeenCalled()

    expect(testEnvironment.spies.logger.spyFor('info')).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Cleanup orphan connections job completed',
        metadata: expect.objectContaining({ skipped: true, deletedCount: 0 })
      })
    )
  })

  it('should not delete a connection that became referenced after the organization scan', async () => {
    const referencedConnId = 'conn-ref'
    const racyConnId = 'conn-attached-late'

    routeSearch({
      // The organization scan only sees `referencedConnId`; the racy connection
      // was attached to an org after this scan passed it.
      orgPages: [
        [{ _source: { connection_ids: [referencedConnId] }, sort: [1] }]
      ],
      connectionPages: [
        [
          {
            _source: { id: referencedConnId, type: 'sql' },
            _id: referencedConnId,
            sort: [2]
          },
          {
            _source: { id: racyConnId, type: 'api' },
            _id: racyConnId,
            sort: [3]
          }
        ]
      ],
      // The live re-check finds the racy connection is now referenced.
      liveReferencedIds: [racyConnId]
    })

    const handler = createCleanupOrphanConnectionsHandler(testEnvironment)

    await handler()

    expect(
      testEnvironment.spies.dataService.spyFor('bulkDeleteDocuments')
    ).not.toHaveBeenCalled()

    expect(testEnvironment.spies.logger.spyFor('warn')).toHaveBeenCalledWith(
      expect.objectContaining({
        message:
          'Rescued still-referenced connections from orphan cleanup deletion',
        metadata: expect.objectContaining({
          rescuedConnectionIds: [racyConnId]
        })
      })
    )

    expect(testEnvironment.spies.logger.spyFor('info')).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Cleanup orphan connections job completed',
        metadata: expect.objectContaining({ rescuedReferencedCount: 1 })
      })
    )
  })

  it('should protect connections created or updated within the grace period', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-07-07T12:00:00Z'))

    const referencedConnId = 'conn-ref'
    const recentConnId = 'conn-recent'
    const oldOrphanConnId = 'conn-old-orphan'

    routeSearch({
      orgPages: [
        [{ _source: { connection_ids: [referencedConnId] }, sort: [1] }]
      ],
      connectionPages: [
        [
          {
            _source: { id: referencedConnId, type: 'sql' },
            _id: referencedConnId,
            sort: [2]
          },
          {
            // Created an hour ago — inside the 24h grace window.
            _source: {
              id: recentConnId,
              type: 'api',
              created_at: '2026-07-07T11:00:00Z',
              updated_at: '2026-07-07T11:00:00Z'
            },
            _id: recentConnId,
            sort: [3]
          },
          {
            // Created two days ago — outside the grace window.
            _source: {
              id: oldOrphanConnId,
              type: 'api',
              created_at: '2026-07-05T12:00:00Z',
              updated_at: '2026-07-05T12:00:00Z'
            },
            _id: oldOrphanConnId,
            sort: [4]
          }
        ]
      ],
      liveReferencedIds: []
    })

    testEnvironment.spies.dataService
      .spyFor('bulkDeleteDocuments')
      .mockResolvedValue({ deleted: 1, errors: [] })

    const handler = createCleanupOrphanConnectionsHandler(testEnvironment)

    await handler()

    expect(
      testEnvironment.spies.dataService.spyFor('bulkDeleteDocuments')
    ).toHaveBeenCalledTimes(1)

    expect(
      testEnvironment.spies.dataService.spyFor('bulkDeleteDocuments')
    ).toHaveBeenCalledWith(
      expect.anything(),
      { doc_ids: [oldOrphanConnId] },
      'cron-cleanup-orphan-connections',
      'system'
    )

    expect(testEnvironment.spies.logger.spyFor('info')).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Cleanup orphan connections job completed',
        metadata: expect.objectContaining({ protectedRecentCount: 1 })
      })
    )
  })

  it('should treat the legacy scalar connection_id as a live reference', async () => {
    const legacyConnId = 'conn-legacy-only'

    routeSearch({
      // The connection is referenced only via the legacy scalar field.
      orgPages: [
        [
          {
            _source: { connection_id: legacyConnId, connection_ids: [] },
            sort: [1]
          }
        ]
      ],
      connectionPages: [
        [
          {
            _source: { id: legacyConnId, type: 'sql' },
            _id: legacyConnId,
            sort: [2]
          }
        ]
      ]
    })

    const handler = createCleanupOrphanConnectionsHandler(testEnvironment)

    await handler()

    expect(testEnvironment.spies.logger.spyFor('info')).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Collected referenced connection IDs via organization scan',
        metadata: expect.objectContaining({ referencedCount: 1 })
      })
    )

    expect(
      testEnvironment.spies.dataService.spyFor('bulkDeleteDocuments')
    ).not.toHaveBeenCalled()
  })

  it('should keep the delete batch when the live re-check query fails', async () => {
    const referencedConnId = 'conn-ref'
    const candidateConnId = 'conn-candidate'

    let call = 0
    testEnvironment.spies.dataService
      .spyFor('searchRawDocuments')
      .mockImplementation(async (_index: string, query: any) => {
        // Live re-check fails.
        if (query?.query?.bool?.should) {
          throw new InternalServerError('Re-check failed')
        }

        call += 1
        if (call === 1) {
          // organization scan
          return {
            hits: {
              hits: [
                { _source: { connection_ids: [referencedConnId] }, sort: [1] }
              ]
            }
          }
        }

        // connection scan
        return {
          hits: {
            hits: [
              {
                _source: { id: referencedConnId, type: 'sql' },
                _id: referencedConnId,
                sort: [2]
              },
              {
                _source: { id: candidateConnId, type: 'api' },
                _id: candidateConnId,
                sort: [3]
              }
            ]
          }
        }
      })

    const handler = createCleanupOrphanConnectionsHandler(testEnvironment)

    await handler()

    expect(
      testEnvironment.spies.dataService.spyFor('bulkDeleteDocuments')
    ).not.toHaveBeenCalled()

    expect(testEnvironment.spies.logger.spyFor('warn')).toHaveBeenCalledWith(
      expect.objectContaining({
        message:
          'Skipping orphan connection deletion batch because the reference re-check failed'
      })
    )
  })

  it('should exclude default connection_id placeholder from organization scan', async () => {
    routeSearch({
      orgPages: [
        [
          {
            _source: {
              connection_id: 'connection_id',
              connection_ids: ['conn-valid']
            },
            sort: [1]
          }
        ]
      ],
      connectionPages: [[]]
    })

    const handler = createCleanupOrphanConnectionsHandler(testEnvironment)

    await handler()

    expect(testEnvironment.spies.logger.spyFor('info')).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Collected referenced connection IDs via organization scan',
        metadata: expect.objectContaining({ referencedCount: 1 })
      })
    )
  })

  /**
   * Failure Scenarios
   */

  it('should log and return partial delete failures', async () => {
    const referencedConnId = 'conn-ref'
    const orphanConn1Id = 'conn-orphan-1'
    const orphanConn2Id = 'conn-orphan-2'

    routeSearch({
      orgPages: [
        [
          {
            _source: {
              connection_id: referencedConnId,
              connection_ids: [referencedConnId]
            },
            sort: [1]
          }
        ]
      ],
      connectionPages: [
        [
          {
            _source: { id: orphanConn1Id, type: 'sql' },
            _id: orphanConn1Id,
            sort: [2]
          },
          {
            _source: { id: orphanConn2Id, type: 'smb' },
            _id: orphanConn2Id,
            sort: [3]
          }
        ]
      ],
      liveReferencedIds: []
    })

    testEnvironment.spies.dataService
      .spyFor('bulkDeleteDocuments')
      .mockResolvedValue({
        deleted: 1,
        errors: [{ doc_id: orphanConn2Id, error: 'Delete failed' }]
      })

    const handler = createCleanupOrphanConnectionsHandler(testEnvironment)

    await handler()

    expect(
      testEnvironment.spies.dataService.spyFor('bulkDeleteDocuments')
    ).toHaveBeenCalledTimes(1)

    expect(testEnvironment.spies.logger.spyFor('warn')).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Failed to delete some orphan connections',
        metadata: expect.objectContaining({
          failedDeletionCount: 1,
          failedDeletions: [{ id: orphanConn2Id, error: 'Delete failed' }]
        })
      })
    )

    expect(testEnvironment.spies.logger.spyFor('info')).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Cleanup orphan connections job completed',
        metadata: expect.objectContaining({
          deletedCount: 1,
          failedDeletionCount: 1,
          failedDeletions: [{ id: orphanConn2Id, error: 'Delete failed' }]
        })
      })
    )
  })

  it('should log error and throw when organization scan fails', async () => {
    const error = new InternalServerError('Organization scan failed')

    testEnvironment.spies.dataService
      .spyFor('searchRawDocuments')
      .mockRejectedValue(error)

    const handler = createCleanupOrphanConnectionsHandler(testEnvironment)

    await expect(handler()).rejects.toThrow('Organization scan failed')

    expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Cleanup orphan connections job failed',
        metadata: expect.objectContaining({
          jobId: 'cleanup-orphan-connections',
          error: 'Organization scan failed'
        })
      })
    )
  })

  it('should handle missing hits in response', async () => {
    testEnvironment.spies.dataService
      .spyFor('searchRawDocuments')
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({ hits: { hits: [] } })

    const handler = createCleanupOrphanConnectionsHandler(testEnvironment)

    await handler()

    // Empty organization scan trips the circuit breaker: no deletion attempted.
    expect(testEnvironment.spies.logger.spyFor('warn')).toHaveBeenCalledWith(
      expect.objectContaining({
        message:
          'Skipping orphan connection deletion because no referenced connections were found'
      })
    )

    expect(
      testEnvironment.spies.dataService.spyFor('bulkDeleteDocuments')
    ).not.toHaveBeenCalled()
  })

  it('should stop scanning when search_after does not advance', async () => {
    const repeatedCursor = [1000]

    testEnvironment.spies.dataService
      .spyFor('searchRawDocuments')
      .mockResolvedValueOnce({
        hits: {
          hits: Array.from({ length: 1000 }, (_, index) => ({
            _source: {
              connection_id: index === 0 ? 'conn-ref' : undefined,
              connection_ids: ['conn-ref']
            },
            sort: repeatedCursor
          }))
        }
      })
      .mockResolvedValueOnce({
        hits: {
          hits: Array.from({ length: 1000 }, () => ({
            _source: {
              connection_id: 'conn-ref',
              connection_ids: ['conn-ref']
            },
            sort: repeatedCursor
          }))
        }
      })
      .mockResolvedValueOnce({ hits: { hits: [] } })

    const handler = createCleanupOrphanConnectionsHandler(testEnvironment)

    await handler()

    expect(testEnvironment.spies.logger.spyFor('warn')).toHaveBeenCalledWith(
      expect.objectContaining({
        message:
          'Stopping orphan connection scan because search_after did not advance',
        metadata: expect.objectContaining({
          jobId: 'cleanup-orphan-connections',
          searchAfter: repeatedCursor
        })
      })
    )
  })

  it('should collect connection IDs from the multi-connection field', async () => {
    const multiConn1Id = 'conn-multi-1'
    const multiConn2Id = 'conn-multi-2'

    routeSearch({
      orgPages: [
        [
          {
            _source: { connection_ids: [multiConn1Id, multiConn2Id] },
            sort: [1]
          }
        ]
      ],
      connectionPages: [[]]
    })

    const handler = createCleanupOrphanConnectionsHandler(testEnvironment)

    await handler()

    expect(testEnvironment.spies.logger.spyFor('info')).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Collected referenced connection IDs via organization scan',
        metadata: expect.objectContaining({ referencedCount: 2 })
      })
    )
  })

  it('should paginate scans and delete orphan connections in batches', async () => {
    const referencedConnId = 'conn-ref'
    const orphanConnectionIds = Array.from(
      { length: 501 },
      (_, index) => `conn-orphan-${index + 1}`
    )

    routeSearch({
      orgPages: [
        Array.from({ length: 1000 }, (_, index) => ({
          _source: { connection_ids: index === 0 ? [referencedConnId] : [] },
          sort: [index + 1]
        })),
        []
      ],
      connectionPages: [
        Array.from({ length: 1000 }, (_, index) => {
          const id =
            index === 0
              ? referencedConnId
              : index <= 500
                ? orphanConnectionIds[index - 1]
                : referencedConnId
          return {
            _source: { id, type: 'sql' },
            _id: id,
            sort: [index + 1001]
          }
        }),
        [
          {
            _source: { id: referencedConnId, type: 'sql' },
            _id: referencedConnId,
            sort: [2001]
          },
          {
            _source: { id: orphanConnectionIds[500], type: 'sql' },
            _id: orphanConnectionIds[500],
            sort: [2002]
          }
        ]
      ],
      liveReferencedIds: []
    })

    testEnvironment.spies.dataService
      .spyFor('bulkDeleteDocuments')
      .mockResolvedValueOnce({ deleted: 500, errors: [] })
      .mockResolvedValueOnce({ deleted: 1, errors: [] })

    const handler = createCleanupOrphanConnectionsHandler(testEnvironment)

    await handler()

    expect(
      testEnvironment.spies.dataService.spyFor('bulkDeleteDocuments')
    ).toHaveBeenCalledTimes(2)

    expect(
      testEnvironment.spies.dataService.spyFor('bulkDeleteDocuments')
    ).toHaveBeenNthCalledWith(
      1,
      expect.anything(),
      { doc_ids: orphanConnectionIds.slice(0, 500) },
      'cron-cleanup-orphan-connections',
      'system'
    )

    expect(
      testEnvironment.spies.dataService.spyFor('bulkDeleteDocuments')
    ).toHaveBeenNthCalledWith(
      2,
      expect.anything(),
      { doc_ids: orphanConnectionIds.slice(500) },
      'cron-cleanup-orphan-connections',
      'system'
    )

    const deletingLogCalls = testEnvironment.spies.logger
      .spyFor('info')
      .mock.calls.filter(
        ([entry]) => entry.message === 'Deleting orphan connections'
      )

    const lastDeletingLogCall = deletingLogCalls[deletingLogCalls.length - 1]

    expect(lastDeletingLogCall?.[0].metadata.orphanCount).toBe(501)
    expect(lastDeletingLogCall?.[0].metadata.batchCount).toBe(2)
  })
})
