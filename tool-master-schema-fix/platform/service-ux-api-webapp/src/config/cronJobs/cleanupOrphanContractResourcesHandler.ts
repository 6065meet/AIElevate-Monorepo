import { getExceptionMessage } from '@/library-common-resources/errors/exceptions'
import type { Logger } from '@/library-common-resources/types/Logger'
import type { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import type { ConfigEntity } from '@/src/config/ConfigEntity'
import type { EnvironmentContainer } from '@/src/environment/EnvironmentContainer'
import type { DataService } from '@/src/services/DataService'

const JOB_ID = 'cleanup-orphan-contract-resources'
const SEARCH_PAGE_SIZE = 1000
const DELETE_BATCH_SIZE = 500

type CleanupResult = {
  resourceType: string
  orphanCount: number
  batchCount: number
  deletedCount: number
  failedDeletions: Array<{ id: string; error: string }>
}

type ActiveContractScanResult = {
  activeContractIds: Set<string>
  malformedContractIds: string[]
}

/**
 * Creates a cron job handler for removing orphaned contract child resources.
 *
 * Flow:
 * 1. Scan contracts to collect all live contract IDs
 * 2. Scan modifiers, standard charges, and provisions
 * 3. Batch-delete child docs whose contract_id no longer exists
 */
export function createCleanupOrphanContractResourcesHandler(
  environment: EnvironmentContainer
) {
  return async () => {
    const logger = environment.getEnvironment().logger
    const dataService = environment.getEnvironment().dataService
    const appConfig = environment.getEnvironment().appConfigEntity

    logger.info({
      message: 'Cleanup orphan contract resources job started',
      metadata: { jobId: JOB_ID }
    })

    try {
      const { activeContractIds, malformedContractIds } =
        await _collectActiveContractIds(dataService, appConfig, logger)

      logger.info({
        message: 'Collected active contract IDs via contract scan',
        metadata: {
          jobId: JOB_ID,
          contractCount: activeContractIds.size,
          malformedContractCount: malformedContractIds.length
        }
      })

      const cleanupTasks = [
        {
          resourceType: 'contracts',
          index: appConfig.getEsIndex('truepay_contracts'),
          promise: _deleteMalformedContracts(
            dataService,
            appConfig.getEsIndex('truepay_contracts'),
            malformedContractIds,
            logger
          )
        },
        {
          resourceType: 'modifiers',
          index: appConfig.getEsIndex('contract_modifiers'),
          promise: _deleteOrphanedContractChildren(
            dataService,
            appConfig.getEsIndex('contract_modifiers'),
            'modifiers',
            activeContractIds,
            logger
          )
        },
        {
          resourceType: 'standard_charges',
          index: appConfig.getEsIndex('contract_standard_charges'),
          promise: _deleteOrphanedContractChildren(
            dataService,
            appConfig.getEsIndex('contract_standard_charges'),
            'standard_charges',
            activeContractIds,
            logger
          )
        },
        {
          resourceType: 'provisions',
          index: appConfig.getEsIndex('contract_provisions'),
          promise: _deleteOrphanedContractChildren(
            dataService,
            appConfig.getEsIndex('contract_provisions'),
            'provisions',
            activeContractIds,
            logger
          )
        }
      ]

      const cleanupResults = await Promise.allSettled(
        cleanupTasks.map(task => task.promise)
      )

      const successfulResults = cleanupResults
        .filter(
          (result): result is PromiseFulfilledResult<CleanupResult> =>
            result.status === 'fulfilled'
        )
        .map(result => result.value)

      const failedResults = cleanupResults.flatMap((result, index) =>
        result.status === 'rejected'
          ? [
              {
                resourceType: cleanupTasks[index].resourceType,
                index: cleanupTasks[index].index,
                reason: result.reason
              }
            ]
          : []
      )

      for (const failedResult of failedResults) {
        logger.error({
          message: 'Cleanup orphan contract resources domain failed',
          metadata: {
            jobId: JOB_ID,
            resourceType: failedResult.resourceType,
            index: failedResult.index,
            error: getExceptionMessage(failedResult.reason)
          }
        })
      }

      if (failedResults.length > 0) {
        throw new Error(
          'One or more orphan contract resource cleanup domains failed; see logs for details'
        )
      }

      logger.info({
        message: 'Cleanup orphan contract resources job completed',
        metadata: {
          jobId: JOB_ID,
          contractCount: activeContractIds.size,
          malformedContractCount: malformedContractIds.length,
          orphanCount: successfulResults.reduce(
            (sum, result) => sum + result.orphanCount,
            0
          ),
          deletedCount: successfulResults.reduce(
            (sum, result) => sum + result.deletedCount,
            0
          ),
          batchCount: successfulResults.reduce(
            (sum, result) => sum + result.batchCount,
            0
          ),
          failedDeletionCount: successfulResults.reduce(
            (sum, result) => sum + result.failedDeletions.length,
            0
          ),
          resourceResults: successfulResults
        }
      })
    } catch (error) {
      logger.error({
        message: 'Cleanup orphan contract resources job failed',
        metadata: {
          jobId: JOB_ID,
          error: getExceptionMessage(error)
        }
      })
      throw error
    }
  }
}

/**
 * Collects all currently active contract IDs using a paginated scan.
 */

async function _collectActiveContractIds(
  dataService: DataService,
  appConfig: ConfigEntity,
  logger: Logger
): Promise<ActiveContractScanResult> {
  const activeContractIds = new Set<string>()
  const malformedContractIds: string[] = []

  await _scanDocuments(
    dataService,
    appConfig.getEsIndex('truepay_contracts'),
    {
      _source: ['id']
    },
    hit => {
      const contractId = hit?._source?.id

      if (typeof contractId === 'string' && contractId.length > 0) {
        activeContractIds.add(contractId)

        return
      }

      if (hit?._id) {
        malformedContractIds.push(hit._id)
      }
    },
    {
      populateSourceId: false
    }
  )

  return {
    activeContractIds,
    malformedContractIds
  }
}

async function _deleteMalformedContracts(
  dataService: DataService,
  index: string,
  malformedContractIds: string[],
  logger: Logger
): Promise<CleanupResult> {
  if (malformedContractIds.length === 0) {
    return {
      resourceType: 'contracts',
      orphanCount: 0,
      batchCount: 0,
      deletedCount: 0,
      failedDeletions: []
    }
  }

  const failedDeletions: Array<{ id: string; error: string }> = []
  let batchCount = 0
  let deletedCount = 0

  for (
    let startIndex = 0;
    startIndex < malformedContractIds.length;
    startIndex += DELETE_BATCH_SIZE
  ) {
    const batchIds = malformedContractIds.slice(
      startIndex,
      startIndex + DELETE_BATCH_SIZE
    )

    batchCount += 1

    logger.info({
      message: 'Deleting malformed contracts missing source id',
      metadata: {
        jobId: JOB_ID,
        resourceType: 'contracts',
        orphanCount: malformedContractIds.length,
        batchCount
      }
    })

    const result = await dataService.bulkDeleteDocuments(
      index,
      { doc_ids: batchIds },
      `cron-${JOB_ID}`,
      'system'
    )

    deletedCount += result.deleted ?? 0
    failedDeletions.push(...(result.errors || []).map(_mapBulkDeleteError))
  }

  if (failedDeletions.length > 0) {
    logger.warn({
      message: 'Failed to delete some malformed contracts missing source id',
      metadata: {
        jobId: JOB_ID,
        resourceType: 'contracts',
        failedDeletionCount: failedDeletions.length,
        failedDeletions
      }
    })
  }

  return {
    resourceType: 'contracts',
    orphanCount: malformedContractIds.length,
    batchCount,
    deletedCount,
    failedDeletions
  }
}

/**
 * Scans one child-resource index and batch-deletes documents whose contract_id
 * no longer exists in the active contract set.
 */

async function _deleteOrphanedContractChildren(
  dataService: DataService,
  index: string,
  resourceType: string,
  activeContractIds: Set<string>,
  logger: Logger
): Promise<CleanupResult> {
  const pendingDeleteIds: string[] = []
  let orphanCount = 0
  let batchCount = 0
  let deletedCount = 0
  const failedDeletions: Array<{ id: string; error: string }> = []

  async function _flushPendingDeletes(): Promise<void> {
    if (pendingDeleteIds.length === 0) {
      return
    }

    batchCount += 1

    const batchIds = [...pendingDeleteIds]
    pendingDeleteIds.length = 0

    logger.info({
      message: 'Deleting orphan contract child resources',
      metadata: {
        jobId: JOB_ID,
        resourceType,
        orphanCount,
        batchCount
      }
    })

    const result = await dataService.bulkDeleteDocuments(
      index,
      { doc_ids: batchIds },
      `cron-${JOB_ID}`,
      'system'
    )

    deletedCount += result.deleted ?? 0

    failedDeletions.push(...(result.errors || []).map(_mapBulkDeleteError))
  }

  await _scanDocuments(
    dataService,
    index,
    {
      _source: ['id', 'contract_id']
    },
    async hit => {
      const docId = hit?._source?.id || hit?._id
      const contractId = hit?._source?.contract_id

      if (!docId) {
        return
      }

      if (
        typeof contractId === 'string' &&
        contractId.length > 0 &&
        activeContractIds.has(contractId)
      ) {
        return
      }

      orphanCount += 1
      pendingDeleteIds.push(docId)

      if (pendingDeleteIds.length < DELETE_BATCH_SIZE) {
        return
      }

      await _flushPendingDeletes()
    }
  )

  await _flushPendingDeletes()

  if (failedDeletions.length > 0) {
    logger.warn({
      message: 'Failed to delete some orphan contract child resources',
      metadata: {
        jobId: JOB_ID,
        resourceType,
        failedDeletionCount: failedDeletions.length,
        failedDeletions
      }
    })
  }

  return {
    resourceType,
    orphanCount,
    batchCount,
    deletedCount,
    failedDeletions
  }
}

/**
 * Scans an Elasticsearch index page by page using search_after.
 */

async function _scanDocuments(
  dataService: DataService,
  index: string,
  baseQuery: Record<string, unknown>,
  onHit: (hit: CommonDomain.EsHit) => void | Promise<void>,
  searchOptions?: {
    populateSourceId?: boolean
  }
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
      `cron-${JOB_ID}`,
      'system',
      searchOptions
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
      throw new Error(
        `Orphan contract resource scan did not advance for index ${index}`
      )
    }

    searchAfter = nextSearchAfter
  }
}

/**
 * Normalizes bulk delete errors into a consistent log-friendly shape.
 */

function _mapBulkDeleteError(error: unknown): { id: string; error: string } {
  if (typeof error !== 'object' || error === null) {
    return {
      id: 'unknown',
      error: getExceptionMessage(error)
    }
  }

  const docId = Reflect.get(error, 'doc_id')
  const fallbackId = Reflect.get(error, 'id')
  const errorMessage = Reflect.get(error, 'error')

  return {
    id:
      typeof docId === 'string'
        ? docId
        : typeof fallbackId === 'string'
          ? fallbackId
          : 'unknown',
    error:
      typeof errorMessage === 'string'
        ? errorMessage
        : getExceptionMessage(error)
  }
}
