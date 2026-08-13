import { getExceptionMessage } from '@/library-common-resources/errors/exceptions'
import type { Logger } from '@/library-common-resources/types/Logger'
import type { ConfigEntity } from '@/src/config/ConfigEntity'
import type { EnvironmentContainer } from '@/src/environment/EnvironmentContainer'
import type { DataService } from '@/src/services/DataService'

const SEARCH_PAGE_SIZE = 1000
const DELETE_BATCH_SIZE = 500
const CRON_REQUEST_TAG = 'cron-cleanup-orphan-connections'
const CRON_SYSTEM_USER = 'system'

/**
 * Placeholder value that the organization schema uses as the default for the
 * legacy scalar `connection_id`. It is not a real connection id and must never
 * be treated as a live reference.
 */
const PLACEHOLDER_CONNECTION_ID = 'connection_id'

/**
 * Connections created or updated within this window are never deleted, even if
 * no organization currently references them.
 *
 * Organization create/update writes the connection document(s) FIRST and the
 * organization document (which carries `connection_ids`) SECOND. Between those
 * two writes there is a short window where a brand-new, perfectly valid
 * connection has no referencing organization yet. Because this job scans
 * organizations first and connections second, a scan that lands inside that
 * window would otherwise classify the new connection as an orphan and delete
 * it. The grace period keeps such connections safe until the referencing
 * organization write has certainly landed (window is seconds; grace is a day).
 */
const RECENT_CONNECTION_GRACE_PERIOD_MS = 24 * 60 * 60 * 1000

interface OrphanCleanupStats {
  orphanCandidateCount: number
  protectedRecentCount: number
  rescuedReferencedCount: number
  batchCount: number
  deletedCount: number
  deletedConnectionIds: string[]
  failedDeletions: Array<{ id: string; error: string }>
}

/**
 * Creates a cron job handler for cleaning up orphan connections.
 *
 * Orphan connections are those not referenced by any organization. The job is
 * deliberately conservative: it must never delete a connection that is still
 * referenced or that was only just created. Safety layers, in order:
 *
 * 1. Circuit breaker — if the organization scan yields zero references, skip
 *    all deletion (an empty result almost always means a bad/partial scan
 *    rather than a genuinely connection-less system).
 * 2. Grace period — never delete a connection created/updated recently, which
 *    covers the create-connection-then-write-org window.
 * 3. Live re-check — immediately before each delete batch, re-query
 *    organizations for the candidate ids (both the multi-connection
 *    `connection_ids` and the legacy scalar `connection_id`) and drop any that
 *    are actually still referenced. This closes the time-of-check/time-of-use
 *    gap between the organization scan and the delete.
 *
 * Flow:
 * 1. Scans organizations to collect all referenced connection IDs.
 * 2. Scans connections and buffers orphan candidates in bounded batches.
 * 3. Re-validates and deletes orphan candidate batches as the scan progresses.
 */
export function createCleanupOrphanConnectionsHandler(
  environment: EnvironmentContainer
) {
  return async () => {
    const logger = environment.getEnvironment().logger
    const dataService = environment.getEnvironment().dataService
    const appConfig = environment.getEnvironment().appConfigEntity
    const now = Date.now()

    logger.info({
      message: 'Cleanup orphan connections job started',
      metadata: { jobId: 'cleanup-orphan-connections' }
    })

    try {
      const referencedConnectionIds = await _collectReferencedConnectionIds(
        dataService,
        appConfig,
        logger
      )

      logger.info({
        message: 'Collected referenced connection IDs via organization scan',
        metadata: {
          jobId: 'cleanup-orphan-connections',
          referencedCount: referencedConnectionIds.size
        }
      })

      // Circuit breaker: a healthy system that has connections effectively
      // always has organizations referencing them. An empty referenced set is
      // far more likely a transient/partial organization scan than a real
      // "everything is orphaned" state, so refuse to delete rather than risk
      // wiping valid connections.
      if (referencedConnectionIds.size === 0) {
        logger.warn({
          message:
            'Skipping orphan connection deletion because no referenced connections were found',
          metadata: {
            jobId: 'cleanup-orphan-connections'
          }
        })

        logger.info({
          message: 'Cleanup orphan connections job completed',
          metadata: {
            jobId: 'cleanup-orphan-connections',
            referencedCount: 0,
            orphanCount: 0,
            deletedCount: 0,
            skipped: true
          }
        })

        return
      }

      const stats = await _deleteOrphanConnections(
        dataService,
        appConfig,
        referencedConnectionIds,
        now,
        logger
      )

      logger.info({
        message: 'Identified orphan connections',
        metadata: {
          jobId: 'cleanup-orphan-connections',
          orphanCount: stats.orphanCandidateCount
        }
      })

      logger.info({
        message: 'Cleanup orphan connections job completed',
        metadata: {
          jobId: 'cleanup-orphan-connections',
          referencedCount: referencedConnectionIds.size,
          orphanCount: stats.orphanCandidateCount,
          protectedRecentCount:
            stats.protectedRecentCount > 0
              ? stats.protectedRecentCount
              : undefined,
          rescuedReferencedCount:
            stats.rescuedReferencedCount > 0
              ? stats.rescuedReferencedCount
              : undefined,
          batchCount: stats.batchCount > 0 ? stats.batchCount : undefined,
          deletedCount: stats.deletedCount,
          deletedConnectionIds:
            stats.deletedConnectionIds.length > 0
              ? stats.deletedConnectionIds
              : undefined,
          failedDeletionCount:
            stats.failedDeletions.length > 0
              ? stats.failedDeletions.length
              : undefined,
          failedDeletions:
            stats.failedDeletions.length > 0 ? stats.failedDeletions : undefined
        }
      })
    } catch (error) {
      logger.error({
        message: 'Cleanup orphan connections job failed',
        metadata: {
          jobId: 'cleanup-orphan-connections',
          error: getExceptionMessage(error)
        }
      })
      throw error
    }
  }
}
/**
 * Collects all connection IDs referenced by organizations using a paginated scan.
 *
 * Collects BOTH the multi-connection `connection_ids` array and the legacy
 * scalar `connection_id` so that connections still referenced only through the
 * legacy field are never treated as orphans. The schema default placeholder
 * value for `connection_id` is ignored.
 */
async function _collectReferencedConnectionIds(
  dataService: DataService,
  appConfig: ConfigEntity,
  logger: Logger
): Promise<Set<string>> {
  const referencedIds = new Set<string>()
  const organizationsIndex = appConfig.getEsIndex('organizations')

  await _scanDocuments(
    dataService,
    organizationsIndex,
    {
      _source: ['connection_id', 'connection_ids']
    },
    hit => {
      const source = hit?._source || {}

      const scalarConnectionId = source.connection_id
      if (
        typeof scalarConnectionId === 'string' &&
        scalarConnectionId.length > 0 &&
        scalarConnectionId !== PLACEHOLDER_CONNECTION_ID
      ) {
        referencedIds.add(scalarConnectionId)
      }

      if (Array.isArray(source.connection_ids)) {
        for (const connectionId of source.connection_ids) {
          if (typeof connectionId === 'string' && connectionId.length > 0) {
            referencedIds.add(connectionId)
          }
        }
      }
    },
    logger
  )

  return referencedIds
}

/**
 * Scans connections and deletes orphan IDs incrementally in bounded batches.
 *
 * A connection is only ever deleted when ALL of the following hold: it is not
 * in the referenced set collected from the organization scan, it is not within
 * the recent-connection grace period, and a live re-check confirms no
 * organization references it at delete time.
 */
async function _deleteOrphanConnections(
  dataService: DataService,
  appConfig: ConfigEntity,
  referencedConnectionIds: Set<string>,
  now: number,
  logger: Logger
): Promise<OrphanCleanupStats> {
  const connectionsIndex = appConfig.getEsIndex('connections')
  const organizationsIndex = appConfig.getEsIndex('organizations')
  const pendingDeleteIds: string[] = []
  let orphanCandidateCount = 0
  let protectedRecentCount = 0
  let rescuedReferencedCount = 0
  let batchCount = 0
  let deletedCount = 0
  const deletedConnectionIds: string[] = []
  const failedDeletions: Array<{ id: string; error: string }> = []

  /**
   * Keep this helper local so it can flush the current delete buffer against
   * the in-flight counters and accumulators without threading that state
   * through a larger top-level helper signature.
   */
  async function _flushPendingDeletes(): Promise<void> {
    if (pendingDeleteIds.length === 0) {
      return
    }

    const batchIds = [...pendingDeleteIds]
    pendingDeleteIds.length = 0

    // Final safety check: re-query organizations right before deleting so a
    // connection that became referenced (or whose reference the first scan
    // missed) since the organization scan is never deleted.
    const { unreferenced, rescued } = await _partitionByLiveReference(
      dataService,
      organizationsIndex,
      batchIds,
      logger
    )

    if (rescued.length > 0) {
      rescuedReferencedCount += rescued.length
      logger.warn({
        message:
          'Rescued still-referenced connections from orphan cleanup deletion',
        metadata: {
          jobId: 'cleanup-orphan-connections',
          rescuedCount: rescued.length,
          rescuedConnectionIds: rescued
        }
      })
    }

    if (unreferenced.length === 0) {
      return
    }

    batchCount += 1

    // Log the exact ids being deleted so a future incident can be traced to
    // the specific connections removed (the ES bulk delete itself records only
    // counts on success).
    logger.info({
      message: 'Deleting orphan connections',
      metadata: {
        jobId: 'cleanup-orphan-connections',
        orphanCount: orphanCandidateCount,
        batchCount,
        deleteCount: unreferenced.length,
        connectionIds: unreferenced
      }
    })

    const result = await dataService.bulkDeleteDocuments(
      connectionsIndex,
      { doc_ids: unreferenced },
      CRON_REQUEST_TAG,
      CRON_SYSTEM_USER
    )

    deletedCount += result.deleted ?? 0

    const batchFailedIds = new Set(
      (result.errors || [])
        .map((error: any) => error.doc_id || error.id)
        .filter(Boolean)
    )
    deletedConnectionIds.push(
      ...unreferenced.filter(id => !batchFailedIds.has(id))
    )

    failedDeletions.push(
      ...(result.errors || []).map((error: any) => ({
        id: error.doc_id || error.id || 'unknown',
        error: error.error || getExceptionMessage(error)
      }))
    )
  }

  await _scanDocuments(
    dataService,
    connectionsIndex,
    {
      _source: ['id', 'type', 'created_at', 'updated_at']
    },
    async hit => {
      // The Elasticsearch document id is authoritative: it is what
      // organizations store in `connection_ids` and what the delete targets.
      // Fall back to `_source.id` only when `_id` is somehow absent.
      const connectionId = hit?._id || hit?._source?.id

      if (!connectionId || referencedConnectionIds.has(connectionId)) {
        return
      }

      // Protect connections that were just created/updated to avoid racing the
      // organization write that references them.
      if (_isWithinGracePeriod(hit?._source, now)) {
        protectedRecentCount += 1
        return
      }

      orphanCandidateCount += 1
      pendingDeleteIds.push(connectionId)

      if (pendingDeleteIds.length < DELETE_BATCH_SIZE) {
        return
      }

      await _flushPendingDeletes()
    },
    logger
  )

  await _flushPendingDeletes()

  if (failedDeletions.length > 0) {
    logger.warn({
      message: 'Failed to delete some orphan connections',
      metadata: {
        jobId: 'cleanup-orphan-connections',
        failedDeletionCount: failedDeletions.length,
        failedDeletions
      }
    })
  }

  return {
    orphanCandidateCount,
    protectedRecentCount,
    rescuedReferencedCount,
    batchCount,
    deletedCount,
    deletedConnectionIds,
    failedDeletions
  }
}

/**
 * Returns true when a connection document was created or updated recently
 * enough to fall inside the deletion grace period. Missing or invalid
 * timestamps are treated as NOT recent — real connections always carry
 * timestamps, and genuinely referenced connections are protected separately by
 * the live re-check.
 */
function _isWithinGracePeriod(source: any, now: number): boolean {
  for (const rawTimestamp of [source?.updated_at, source?.created_at]) {
    if (typeof rawTimestamp !== 'string') {
      continue
    }

    const timestamp = Date.parse(rawTimestamp)

    if (
      !Number.isNaN(timestamp) &&
      now - timestamp < RECENT_CONNECTION_GRACE_PERIOD_MS
    ) {
      return true
    }
  }

  return false
}

/**
 * Splits candidate connection ids into those still referenced by an
 * organization (via `connection_ids` OR the legacy `connection_id`) and those
 * that are genuinely unreferenced, using a single live organization query.
 *
 * If the re-check query itself fails, every candidate is treated as rescued
 * (kept) so a transient Elasticsearch error can never cause a deletion.
 */
async function _partitionByLiveReference(
  dataService: DataService,
  organizationsIndex: string,
  candidateIds: string[],
  logger: Logger
): Promise<{ unreferenced: string[]; rescued: string[] }> {
  if (candidateIds.length === 0) {
    return { unreferenced: [], rescued: [] }
  }

  let result: Awaited<ReturnType<DataService['searchRawDocuments']>>
  try {
    result = await dataService.searchRawDocuments(
      organizationsIndex,
      {
        size: SEARCH_PAGE_SIZE,
        _source: ['connection_id', 'connection_ids'],
        query: {
          bool: {
            should: [
              { terms: { connection_id: candidateIds } },
              { terms: { connection_ids: candidateIds } }
            ],
            minimum_should_match: 1
          }
        }
      },
      CRON_REQUEST_TAG,
      CRON_SYSTEM_USER
    )
  } catch (error) {
    logger.warn({
      message:
        'Skipping orphan connection deletion batch because the reference re-check failed',
      metadata: {
        jobId: 'cleanup-orphan-connections',
        candidateCount: candidateIds.length,
        error: getExceptionMessage(error)
      }
    })

    return { unreferenced: [], rescued: candidateIds }
  }

  const stillReferenced = new Set<string>()
  for (const hit of result.hits?.hits || []) {
    const source = hit?._source || {}

    if (typeof source.connection_id === 'string') {
      stillReferenced.add(source.connection_id)
    }

    if (Array.isArray(source.connection_ids)) {
      for (const connectionId of source.connection_ids) {
        if (typeof connectionId === 'string') {
          stillReferenced.add(connectionId)
        }
      }
    }
  }

  const unreferenced: string[] = []
  const rescued: string[] = []

  for (const candidateId of candidateIds) {
    if (stillReferenced.has(candidateId)) {
      rescued.push(candidateId)
    } else {
      unreferenced.push(candidateId)
    }
  }

  return { unreferenced, rescued }
}

/**
 * Scans an index page by page using search_after and invokes the callback for each hit.
 */
async function _scanDocuments(
  dataService: DataService,
  index: string,
  baseQuery: Record<string, unknown>,
  onHit: (hit: any) => void | Promise<void>,
  logger?: Logger
): Promise<void> {
  let searchAfter: unknown[] | undefined

  while (true) {
    const query = {
      ...baseQuery,
      size: SEARCH_PAGE_SIZE,
      sort: [{ _doc: 'asc' }],
      ...(searchAfter ? { search_after: searchAfter } : {})
    }

    const result = await dataService.searchRawDocuments(
      index,
      query,
      CRON_REQUEST_TAG,
      CRON_SYSTEM_USER
    )

    const hits = result.hits?.hits || []

    if (hits.length === 0) {
      return
    }

    for (const hit of hits) {
      await onHit(hit)
    }

    if (hits.length < SEARCH_PAGE_SIZE) {
      return
    }

    const lastHit = hits[hits.length - 1]
    const nextSearchAfter = lastHit?.sort

    if (!nextSearchAfter) {
      return
    }

    if (
      searchAfter &&
      JSON.stringify(nextSearchAfter) === JSON.stringify(searchAfter)
    ) {
      logger?.warn({
        message:
          'Stopping orphan connection scan because search_after did not advance',
        metadata: {
          jobId: 'cleanup-orphan-connections',
          index,
          searchAfter: nextSearchAfter
        }
      })

      return
    }

    searchAfter = nextSearchAfter
  }
}
