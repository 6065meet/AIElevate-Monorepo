import { getExceptionMessage } from '@/library-common-resources/errors/exceptions'
import type { EnvironmentContainer } from '@/src/environment/EnvironmentContainer'

/**
 * Creates the hourly backfill job handler for contract display-name fields.
 */
export function createBackfillContractDisplayNamesHandler(
  environment: EnvironmentContainer
) {
  return async () => {
    const logger = environment.getEnvironment().logger

    logger.info({
      message: 'Backfill contract display names job started',
      metadata: { jobId: 'backfill-contract-display-names' }
    })

    try {
      const result = await environment
        .getEnvironment()
        .contractService.backfillMissingDisplayNames({
          requestId: 'cron-backfill-contract-display-names',
          userId: 'system'
        })

      logger.info({
        message: 'Backfill contract display names job completed',
        metadata: {
          jobId: 'backfill-contract-display-names',
          ...result
        }
      })
    } catch (error) {
      logger.error({
        message: 'Backfill contract display names job failed',
        metadata: {
          jobId: 'backfill-contract-display-names',
          error: getExceptionMessage(error)
        }
      })

      throw error
    }
  }
}
