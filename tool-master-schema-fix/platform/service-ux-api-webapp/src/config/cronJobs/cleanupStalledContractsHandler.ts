import { getExceptionMessage } from '@/library-common-resources/errors/exceptions'
import type { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import type { EnvironmentContainer } from '@/src/environment/EnvironmentContainer'

/**
 * Creates a cron handler that cleans up stalled TruePay contracts.
 *
 * **Context:**
 * When contracts are uploaded and processed, they transition through several states:
 * - `uploading` - File is being uploaded to storage
 * - `processing` - File is being parsed and analyzed
 * - `uploaded` or `processed` - Successfully completed
 * - `uploading-error` or `processing-error` - Failed states
 *
 * **Why we have this cron:**
 * In production, contracts can occasionally get stuck in `uploading` or `processing` states
 * due to:
 * - Network interruptions during upload
 * - Processing service crashes or timeouts
 * - Uncaught exceptions in processing pipeline
 * - Client disconnects before upload completes
 *
 * Without this cleanup job, these contracts would remain in limbo indefinitely, appearing
 * to users as perpetually "in progress" when they've actually stalled. This creates confusion
 * and prevents users from retrying or taking corrective action.
 *
 * **What this handler does:**
 * 1. Queries Elasticsearch for contracts in `uploading` or `processing` states where
 *    `status_updated_at` is more than 24 hours old
 * 2. For `uploading` contracts, checks if an active upload progress file exists
 *    - If progress file exists and shows active upload, skips the contract (legitimate in-progress)
 *    - Otherwise, marks it as `uploading-error`
 * 3. For `processing` contracts older than 24 hours, marks them as `processing-error`
 * 4. Updates the contract status and `status_updated_at` timestamp in Elasticsearch
 * 5. Logs detailed information about each contract processed, including how long it was stalled
 *
 * This allows users to see that the contract failed and take appropriate action
 * (retry upload, contact support, etc.) rather than waiting indefinitely.
 *
 * @param environment - The environment container with logger, dataService, and contractsController
 * @returns An async handler function for the cron job
 */
export function createCleanupStalledContractsHandler(
  environment: EnvironmentContainer
) {
  return async () => {
    const logger = environment.getEnvironment().logger
    const dataService = environment.getEnvironment().dataService
    const contractsIndex = environment
      .getEnvironment()
      .appConfigEntity.getEsIndex('truepay_contracts')
    const contractsController = environment.getEnvironment().contractsController

    logger.info({
      message: 'Cleanup stalled contracts job started',
      metadata: { jobId: 'cleanup-stalled-contracts' }
    })

    try {
      // Calculate timestamp for 24 hours ago
      const twentyFourHoursAgo = new Date(
        Date.now() - 24 * 60 * 60 * 1000
      ).toISOString()

      // Query for contracts stuck in uploading or processing for >24 hours
      const baseQuery = {
        query: {
          bool: {
            must: [
              {
                terms: {
                  status: ['uploading', 'processing']
                }
              },
              {
                range: {
                  status_updated_at: {
                    lt: twentyFourHoursAgo
                  }
                }
              }
            ]
          }
        },
        size: 1000,
        sort: [{ status_updated_at: 'asc' }, { _doc: 'asc' }]
      }

      let allStalledContracts: CommonDomain.EsSearchResults['hits']['hits'] = []
      let searchAfter: unknown[] | undefined
      let hasMore = true

      // Paginate through all results using search_after
      while (hasMore) {
        const query = searchAfter
          ? { ...baseQuery, search_after: searchAfter }
          : baseQuery

        const searchResults = await dataService.searchDocuments(
          contractsIndex,
          query,
          'cron-cleanup-stalled-contracts',
          'system'
        )

        const hits = searchResults.results.hits.hits

        if (hits.length === 0) {
          break
        }

        allStalledContracts = allStalledContracts.concat(hits)

        if (hits.length < baseQuery.size) {
          hasMore = false
        } else {
          const lastHit = hits[hits.length - 1]
          searchAfter = lastHit.sort
        }
      }

      if (allStalledContracts.length === 0) {
        logger.info({
          message: 'No stalled contracts found',
          metadata: { jobId: 'cleanup-stalled-contracts' }
        })
        return
      }

      logger.info({
        message: 'Found stalled contracts',
        metadata: {
          jobId: 'cleanup-stalled-contracts',
          count: allStalledContracts.length
        }
      })

      // Process each stalled contract
      const updatePromises = allStalledContracts.map(async hit => {
        const contractId = hit._id
        const contract = hit._source
        const currentStatus = contract.status

        try {
          // For uploading contracts, check if progress file exists
          if (currentStatus === 'uploading') {
            const progress = await contractsController.readProgress(contractId)

            // Skip if progress file exists and status is still uploading (active upload)
            if (progress && progress.status === 'uploading') {
              logger.info({
                message: 'Skipping contract with active upload',
                metadata: {
                  jobId: 'cleanup-stalled-contracts',
                  contractId,
                  contractName: contract.contract_name
                }
              })
              return { success: true, contractId, skipped: true }
            }
          }

          // Determine new error status
          const newStatus =
            currentStatus === 'uploading'
              ? 'uploading-error'
              : 'processing-error'

          // Calculate how long the contract has been stuck
          const statusUpdatedAt = new Date(contract.status_updated_at)
          const now = new Date()
          const hoursSinceChange = Math.floor(
            (now.getTime() - statusUpdatedAt.getTime()) / (1000 * 60 * 60)
          )

          // Update contract status to error state
          const updatedContract = {
            ...contract,
            status: newStatus,
            status_updated_at: new Date().toISOString()
          }

          await dataService.createOrUpdateDocument(
            contractsIndex,
            contractId,
            updatedContract,
            'cron-cleanup-stalled-contracts',
            'system'
          )

          logger.info({
            message: 'Contract marked as stalled',
            metadata: {
              jobId: 'cleanup-stalled-contracts',
              contractId,
              contractName: contract.contract_name,
              oldStatus: currentStatus,
              newStatus,
              hoursStalled: hoursSinceChange
            }
          })

          return { success: true, contractId }
        } catch (error) {
          logger.error({
            message: 'Failed to update stalled contract',
            metadata: {
              jobId: 'cleanup-stalled-contracts',
              contractId,
              error: getExceptionMessage(error)
            }
          })

          return { success: false, contractId }
        }
      })

      // Wait for all updates to complete
      const results = await Promise.allSettled(updatePromises)

      // Count successes, failures, and skipped
      const successCount = results.filter(
        r => r.status === 'fulfilled' && r.value.success && !r.value.skipped
      ).length
      const skippedCount = results.filter(
        r => r.status === 'fulfilled' && r.value.success && r.value.skipped
      ).length
      const errorCount = results.length - successCount - skippedCount

      logger.info({
        message: 'Cleanup stalled contracts job completed',
        metadata: {
          jobId: 'cleanup-stalled-contracts',
          total: allStalledContracts.length,
          updated: successCount,
          skipped: skippedCount,
          failed: errorCount
        }
      })
    } catch (error) {
      logger.error({
        message: 'Cleanup stalled contracts job failed',
        metadata: {
          jobId: 'cleanup-stalled-contracts',
          error: getExceptionMessage(error)
        }
      })
      throw error
    }
  }
}
