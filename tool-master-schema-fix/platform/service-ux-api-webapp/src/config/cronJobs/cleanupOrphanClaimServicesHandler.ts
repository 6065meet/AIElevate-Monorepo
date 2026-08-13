import { getExceptionMessage } from '@/library-common-resources/errors/exceptions'
import type { Logger } from '@/library-common-resources/types/Logger'
import type { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import type { ConfigEntity } from '@/src/config/ConfigEntity'
import type { EnvironmentContainer } from '@/src/environment/EnvironmentContainer'
import type { DataService } from '@/src/services/DataService'

const JOB_ID = 'cleanup-orphan-claim-services'
const SEARCH_PAGE_SIZE = 1000
const DELETE_BATCH_SIZE = 500

type ScanResult = {
  scannedDocs: number
  orphanCount: number
  claimOrphanCount: number
  organizationOrphanCount: number
  bothOrphanCount: number
  batchCount: number
  deletedCount: number
  failedDeletions: Array<{ id: string; error: string }>
}

/* Creates a cron job handler for deleting orphaned claim service documents. */
export function createCleanupOrphanClaimServicesHandler(
  environment: EnvironmentContainer
) {
  return async () => {
    const logger = environment.getEnvironment().logger
    const dataService = environment.getEnvironment().dataService
    const appConfig = environment.getEnvironment().appConfigEntity

    logger.info({
      message: 'Cleanup orphan claim services job started',
      metadata: { jobId: JOB_ID }
    })

    try {
      const validClaimIdentifiers = await _collectValidClaimIdentifiers(
        dataService,
        appConfig,
        logger
      )

      logger.info({
        message: 'Collected valid claim identifiers via claim scan',
        metadata: {
          jobId: JOB_ID,
          claimCount: validClaimIdentifiers.size
        }
      })

      _assertReferenceScanNotEmpty('claim', validClaimIdentifiers)

      const validOrganizationIdentifiers =
        await _collectValidOrganizationIdentifiers(
          dataService,
          appConfig,
          logger
        )

      logger.info({
        message:
          'Collected valid organization identifiers via organization scan',
        metadata: {
          jobId: JOB_ID,
          organizationCount: validOrganizationIdentifiers.size
        }
      })

      _assertReferenceScanNotEmpty('organization', validOrganizationIdentifiers)

      const cleanupResult = await _deleteOrphanClaimServices(
        dataService,
        appConfig,
        validClaimIdentifiers,
        validOrganizationIdentifiers,
        logger
      )

      logger.info({
        message: 'Cleanup orphan claim services job completed',
        metadata: {
          jobId: JOB_ID,
          claimCount: validClaimIdentifiers.size,
          organizationCount: validOrganizationIdentifiers.size,
          scannedDocs: cleanupResult.scannedDocs,
          orphanCount: cleanupResult.orphanCount,
          claimOrphanCount: cleanupResult.claimOrphanCount,
          organizationOrphanCount: cleanupResult.organizationOrphanCount,
          bothOrphanCount: cleanupResult.bothOrphanCount,
          batchCount:
            cleanupResult.batchCount > 0 ? cleanupResult.batchCount : undefined,
          deletedCount: cleanupResult.deletedCount,
          failedDeletionCount:
            cleanupResult.failedDeletions.length > 0
              ? cleanupResult.failedDeletions.length
              : undefined,
          failedDeletions:
            cleanupResult.failedDeletions.length > 0
              ? cleanupResult.failedDeletions
              : undefined
        }
      })
    } catch (error) {
      logger.error({
        message: 'Cleanup orphan claim services job failed',
        metadata: {
          jobId: JOB_ID,
          error: getExceptionMessage(error)
        }
      })
      throw error
    }
  }
}

/* Collects the set of valid claim identifiers from the claims index. */
async function _collectValidClaimIdentifiers(
  dataService: DataService,
  appConfig: ConfigEntity,
  logger: Logger
): Promise<Set<string>> {
  const validClaimIdentifiers = new Set<string>()

  await _scanDocuments(
    dataService,
    appConfig.getEsIndex('claims'),
    {
      _source: ['id', 'source_claim_guid']
    },
    hit => {
      const source = hit?._source || {}
      const claimIdentifiers = [hit?._id, source.id, source.source_claim_guid]

      for (const claimIdentifier of claimIdentifiers) {
        if (typeof claimIdentifier === 'string' && claimIdentifier.trim()) {
          validClaimIdentifiers.add(claimIdentifier)
        }
      }
    },
    logger
  )

  return validClaimIdentifiers
}

/* Collects the set of valid organization identifiers from the organizations index. */
async function _collectValidOrganizationIdentifiers(
  dataService: DataService,
  appConfig: ConfigEntity,
  logger: Logger
): Promise<Set<string>> {
  const validOrganizationIdentifiers = new Set<string>()

  await _scanDocuments(
    dataService,
    appConfig.getEsIndex('organizations'),
    {
      _source: ['id']
    },
    hit => {
      if (_isNonEmptyString(hit?._id)) {
        validOrganizationIdentifiers.add(hit._id)
      }
    },
    logger
  )

  return validOrganizationIdentifiers
}

/* Deletes orphan claim services in bounded batches. */
async function _deleteOrphanClaimServices(
  dataService: DataService,
  appConfig: ConfigEntity,
  validClaimIdentifiers: Set<string>,
  validOrganizationIdentifiers: Set<string>,
  logger: Logger
): Promise<ScanResult> {
  const claimServicesIndex = appConfig.getEsIndex('claim_services')
  const pendingDeleteIds: string[] = []
  let scannedDocs = 0
  let orphanCount = 0
  let claimOrphanCount = 0
  let organizationOrphanCount = 0
  let bothOrphanCount = 0
  let batchCount = 0
  let deletedCount = 0
  const failedDeletions: Array<{ id: string; error: string }> = []

  async function flushPendingDeletes(): Promise<void> {
    if (pendingDeleteIds.length === 0) {
      return
    }

    batchCount += 1

    const batchIds = [...pendingDeleteIds]
    pendingDeleteIds.length = 0

    logger.info({
      message: 'Deleting orphan claim services',
      metadata: {
        jobId: JOB_ID,
        orphanCount,
        claimOrphanCount,
        organizationOrphanCount,
        bothOrphanCount,
        batchCount
      }
    })

    const result = await dataService.bulkDeleteDocuments(
      claimServicesIndex,
      { doc_ids: batchIds },
      'cron-cleanup-orphan-claim-services',
      'system'
    )

    deletedCount += result.deleted ?? 0

    failedDeletions.push(
      ...(result.errors || []).map((error: any) => ({
        id: error.doc_id || error.id || 'unknown',
        error: error.error || getExceptionMessage(error)
      }))
    )
  }

  await _scanDocuments(
    dataService,
    claimServicesIndex,
    {
      _source: ['claim_id', 'organization_id']
    },
    async hit => {
      scannedDocs += 1

      const claimId = hit?._source?.claim_id
      const organizationId = hit?._source?.organization_id
      const isClaimOrphan =
        !_isNonEmptyString(claimId) || !validClaimIdentifiers.has(claimId)
      const isOrganizationOrphan =
        !_isNonEmptyString(organizationId) ||
        !validOrganizationIdentifiers.has(organizationId)
      const isOrphan = isClaimOrphan || isOrganizationOrphan

      if (!isOrphan) {
        return
      }

      orphanCount += 1

      if (isClaimOrphan) {
        claimOrphanCount += 1
      }

      if (isOrganizationOrphan) {
        organizationOrphanCount += 1
      }

      if (isClaimOrphan && isOrganizationOrphan) {
        bothOrphanCount += 1
      }

      pendingDeleteIds.push(hit._id)

      if (pendingDeleteIds.length < DELETE_BATCH_SIZE) {
        return
      }

      await flushPendingDeletes()
    },
    logger
  )

  await flushPendingDeletes()

  return {
    scannedDocs,
    orphanCount,
    claimOrphanCount,
    organizationOrphanCount,
    bothOrphanCount,
    batchCount,
    deletedCount,
    failedDeletions
  }
}

/* Returns true when a value is a non-blank string. */
function _isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

/* Fails closed when a reference scan looks suspiciously empty. */
function _assertReferenceScanNotEmpty(
  referenceName: string,
  identifiers: Set<string>
): void {
  if (identifiers.size > 0) {
    return
  }

  throw new Error(
    `Cleanup orphan claim services aborted: ${referenceName} reference scan returned 0 identifiers`
  )
}

/* Scans an index using search_after and forwards each hit to the callback. */
async function _scanDocuments(
  dataService: DataService,
  index: string,
  requestBody: Record<string, unknown>,
  onHit: (hit: CommonDomain.EsHit) => void | Promise<void>,
  logger: Logger
): Promise<void> {
  let searchAfter: unknown[] | undefined
  let hasMore = true

  while (hasMore) {
    const query = {
      query: { match_all: {} },
      size: SEARCH_PAGE_SIZE,
      sort: [{ _doc: 'asc' }],
      ...requestBody,
      ...(searchAfter ? { search_after: searchAfter } : {})
    }

    const searchResult = await dataService.searchRawDocuments(
      index,
      query,
      'cron-cleanup-orphan-claim-services',
      'system'
    )

    const hits = searchResult.hits.hits

    if (hits.length === 0) {
      break
    }

    for (const hit of hits) {
      await onHit(hit)
    }

    if (hits.length < SEARCH_PAGE_SIZE) {
      hasMore = false
      continue
    }

    const nextSearchAfter = hits[hits.length - 1]?.sort
    if (
      searchAfter &&
      JSON.stringify(nextSearchAfter) === JSON.stringify(searchAfter)
    ) {
      logger.warn({
        message:
          'Stopping orphan claim service scan because search_after did not advance',
        metadata: { jobId: JOB_ID, searchAfter: nextSearchAfter }
      })
      break
    }

    searchAfter = nextSearchAfter
  }
}
