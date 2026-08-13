import { getExceptionMessage } from '@/library-common-resources/errors/exceptions'
import type { EnvironmentContainer } from '@/src/environment/EnvironmentContainer'

/**
 * Creates a cron job handler for cleaning up orphan organization references across the system.
 */
export function createCleanupOrphanOrganizationReferencesHandler(
  environment: EnvironmentContainer
) {
  return async () => {
    const logger = environment.getEnvironment().logger

    logger.info({
      message: 'Cleanup orphan organizations job started',
      metadata: { jobId: 'cleanup-orphan-organizations' }
    })

    try {
      const result = await environment
        .getEnvironment()
        .organizationService.cleanupOrphanOrganizationReferences([], {
          requestId: 'cron-cleanup-orphan-organizations',
          userId: 'system'
        })

      logger.info({
        message: 'Cleanup orphan organizations job completed',
        metadata: {
          jobId: 'cleanup-orphan-organizations',
          ...result
        }
      })
    } catch (error) {
      logger.error({
        message: 'Cleanup orphan organizations job failed',
        metadata: {
          jobId: 'cleanup-orphan-organizations',
          error: getExceptionMessage(error)
        }
      })
      throw error
    }
  }
}
