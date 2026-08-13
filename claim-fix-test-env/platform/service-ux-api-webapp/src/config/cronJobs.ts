import { getExceptionMessage } from '@/library-common-resources/errors/exceptions'
import type { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import type { CronDomain } from '@/library-common-resources/validators/domains/Cron'
import type { EnvironmentContainer } from '@/src/environment/EnvironmentContainer'
import type { CronService } from '@/src/services/CronService'

/**
 * CronJobRegistry - Central registry for all cron jobs.
 *
 * To add a new job, create a new method that returns CronJobDefinition
 *
 * That's it! The job will automatically be registered on startup.
 */
export class CronJobRegistry {
  constructor(private environment: EnvironmentContainer) {}

  /**
   * Expire contracts job
   * Runs daily at midnight EST to check and expire contracts
   */
  expireContracts(): CronDomain.CronJobDefinition {
    return {
      jobId: 'expire-contracts',
      name: 'Expire Contracts',
      cronExpression: '0 0 * * *', // Runs daily at midnight
      enabled: true,
      timezone: 'America/New_York',
      description:
        'Updates contract status to "expired" when effective_date_end has passed',
      handler: async () => {
        const logger = this.environment.getEnvironment().logger
        const dataService = this.environment.getEnvironment().dataService
        const contractsIndex = this.environment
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
  }

  /**
   * Cleanup stalled contracts job
   * Runs every hour to check for contracts stuck in uploading or processing statuses
   */
  cleanupStalledContracts(): CronDomain.CronJobDefinition {
    return {
      jobId: 'cleanup-stalled-contracts',
      name: 'Cleanup Stalled Contracts',
      cronExpression: '0 * * * *', // Runs every hour
      enabled: true,
      timezone: 'America/New_York',
      description:
        'Updates contracts stuck in uploading or processing statuses for >24 hours to error states',
      handler: async () => {
        const logger = this.environment.getEnvironment().logger
        const dataService = this.environment.getEnvironment().dataService
        const contractsIndex = this.environment
          .getEnvironment()
          .appConfigEntity.getEsIndex('truepay_contracts')
        const contractsController =
          this.environment.getEnvironment().contractsController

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

          let allStalledContracts: CommonDomain.EsSearchResults['hits']['hits'] =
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
                const progress =
                  await contractsController.readProgress(contractId)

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
  }

  /**
   * Automatically discovers and returns all job definitions.
   * Any method that returns a CronJobDefinition will be automatically included.
   *
   * To add a new job: Just create a method that returns CronJobDefinition.
   * Methods starting with underscore (_) are ignored (use for helper methods).
   */
  getAllJobs(): CronDomain.CronJobDefinition[] {
    const jobs: CronDomain.CronJobDefinition[] = []
    const prototype = Object.getPrototypeOf(this)
    const methodNames = Object.getOwnPropertyNames(prototype)

    for (const methodName of methodNames) {
      // Skip constructor, this method, and private methods (starting with _)
      if (
        methodName === 'constructor' ||
        methodName === 'getAllJobs' ||
        methodName.startsWith('_')
      ) {
        continue
      }

      const method = (this as any)[methodName]
      if (typeof method === 'function') {
        try {
          const result = method.call(this)
          // Check if result looks like a CronJobDefinition
          if (result && typeof result === 'object' && 'jobId' in result) {
            jobs.push(result)
          }
        } catch (error) {
          const message = getExceptionMessage(error)
          // Log and continue so one failing job definition doesn't block others
          console.error(
            `Failed to load cron job definition from method "${methodName}": ${message}`
          )
        }
      }
    }

    return jobs
  }
}

/**
 * Register all cron jobs with the CronService
 */
export function registerAllCronJobs(
  cronService: CronService,
  environment: EnvironmentContainer
): void {
  const registry = new CronJobRegistry(environment)
  const jobs = registry.getAllJobs()

  for (const jobDefinition of jobs) {
    cronService.registerJob(jobDefinition)
  }
}
