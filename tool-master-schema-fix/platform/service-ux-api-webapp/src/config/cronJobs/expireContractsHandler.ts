import { getExceptionMessage } from '@/library-common-resources/errors/exceptions'
import type { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import type { EnvironmentContainer } from '@/src/environment/EnvironmentContainer'

/**
 * Cron handler that automatically expires TruePay contracts that have passed their end date.
 *
 * **Context:**
 * TruePay contracts have an effective_date_end field that defines when the contract expires.
 * When this date passes, the contract should transition to 'expired' status. This handler
 * identifies and updates contracts that have passed their end date but haven't been marked
 * as expired yet.
 *
 * **Why it's needed:**
 * - Ensures contract status accurately reflects current validity
 * - Maintains data consistency for billing, reporting, and access control
 * - Prevents active contracts from remaining in non-expired state indefinitely
 *
 * **What it does:**
 * 1. Queries Elasticsearch for contracts where effective_date_end < now and status != 'expired'
 * 2. Processes contracts in batches of 1000 using scroll API for performance
 * 3. Updates each contract's status to 'expired' and records updated_at timestamp
 * 4. Uses try-catch to ensure individual failures don't stop batch processing
 * 5. Logs detailed progress, success, and error metrics
 *
 * **When it runs:**
 * Configured in cronJobs.ts (typically daily or hourly depending on business requirements)
 *
 * @param environment - The environment container providing logger, dataService, and config
 * @returns Async function that executes the contract expiration logic
 */
export function createExpireContractsHandler(
  environment: EnvironmentContainer
) {
  return async () => {
    const logger = environment.getEnvironment().logger
    const dataService = environment.getEnvironment().dataService
    const contractsIndex = environment
      .getEnvironment()
      .appConfigEntity.getEsIndex('truepay_contracts')

    logger.info({
      message: 'Expire contracts job started',
      metadata: { jobId: 'expire-contracts' }
    })

    try {
      // Query for contracts that have passed their end date and are not already expired
      // We need contracts where:
      // 1. effective_date_end < now (past end date)
      // 2. status != 'expired' (not already expired)
      const now = new Date().toISOString()

      const baseQuery = {
        query: {
          bool: {
            must: [
              {
                range: {
                  effective_date_end: {
                    lt: now
                  }
                }
              }
            ],
            must_not: [
              {
                term: {
                  status: 'expired'
                }
              }
            ]
          }
        },
        size: 1000,
        sort: [{ effective_date_end: 'asc' }, { _doc: 'asc' }] // Sort by end date then doc order for deterministic pagination
      }

      let allContractsToExpire: CommonDomain.EsSearchResults['hits']['hits'] =
        []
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
          'cron-expire-contracts',
          'system'
        )

        const hits = searchResults.results.hits.hits

        if (hits.length === 0) {
          break
        }

        allContractsToExpire = allContractsToExpire.concat(hits)

        // If we got fewer results than the page size, we're done
        if (hits.length < baseQuery.size) {
          hasMore = false
        } else {
          // Get the sort value from the last document for next page
          const lastHit = hits[hits.length - 1]
          searchAfter = lastHit.sort
        }
      }

      if (allContractsToExpire.length === 0) {
        logger.info({
          message: 'No contracts to expire',
          metadata: { jobId: 'expire-contracts' }
        })
        return
      }

      logger.info({
        message: 'Found contracts to expire',
        metadata: {
          jobId: 'expire-contracts',
          count: allContractsToExpire.length
        }
      })

      // Update each contract's status to 'expired' in parallel
      const updatePromises = allContractsToExpire.map(async hit => {
        const contractId = hit._id
        const contract = hit._source

        try {
          // Update the contract with expired status
          const updatedContract = {
            ...contract,
            status: 'expired'
          }

          await dataService.createOrUpdateDocument(
            contractsIndex,
            contractId,
            updatedContract,
            'cron-expire-contracts',
            'system'
          )

          logger.info({
            message: 'Contract expired successfully',
            metadata: {
              jobId: 'expire-contracts',
              contractId,
              contractName: contract.contract_name,
              effectiveDateEnd: contract.effective_date_end
            }
          })

          return { success: true, contractId }
        } catch (error) {
          logger.error({
            message: 'Failed to expire contract',
            metadata: {
              jobId: 'expire-contracts',
              contractId,
              error: getExceptionMessage(error)
            }
          })

          return { success: false, contractId }
        }
      })

      // Wait for all updates to complete
      const results = await Promise.allSettled(updatePromises)

      // Count successes and failures
      const successCount = results.filter(
        r => r.status === 'fulfilled' && r.value.success
      ).length
      const errorCount = results.length - successCount

      logger.info({
        message: 'Expire contracts job completed',
        metadata: {
          jobId: 'expire-contracts',
          total: allContractsToExpire.length,
          successful: successCount,
          failed: errorCount
        }
      })
    } catch (error) {
      logger.error({
        message: 'Expire contracts job failed',
        metadata: {
          jobId: 'expire-contracts',
          error: getExceptionMessage(error)
        }
      })
      throw error
    }
  }
}
