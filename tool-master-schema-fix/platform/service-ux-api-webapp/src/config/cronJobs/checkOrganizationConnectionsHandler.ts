import { getExceptionMessage } from '@/library-common-resources/errors/exceptions'
import type { EnvironmentContainer } from '@/src/environment/EnvironmentContainer'

/**
 * Creates a cron handler that checks connection health for all organizations.
 *
 * The handler uses existing controller methods to:
 * 1. Fetch all organizations
 * 2. Resolve connection IDs from both legacy and multi-connection formats
 * 3. Test each connection by ID
 * 4. Log aggregate results (success/failure/skipped)
 *
 * @param environment - The environment container with logger and controllers
 * @returns An async handler function for the cron job
 */
export function createCheckOrganizationConnectionsHandler(
  environment: EnvironmentContainer
) {
  return async () => {
    const logger = environment.getEnvironment().logger
    const connectionController =
      environment.getEnvironment().connectionController

    logger.info({
      message: 'Check organization connections job started',
      metadata: { jobId: 'check-organization-connections' }
    })

    try {
      const startedAtMs = Date.now()
      const startedAt = new Date(startedAtMs).toISOString()

      const summary = await connectionController.checkOrganizationConnections(
        'cron-check-organization-connections',
        'system'
      )

      const completedAt = new Date().toISOString()
      const durationMs = Date.now() - startedAtMs

      logger.info({
        message: 'Check organization connections job completed',
        metadata: {
          jobId: 'check-organization-connections',
          startedAt,
          completedAt,
          durationMs,
          ...summary
        }
      })
    } catch (error) {
      logger.error({
        message: 'Check organization connections job failed',
        metadata: {
          jobId: 'check-organization-connections',
          error: getExceptionMessage(error)
        }
      })
      throw error
    }
  }
}
