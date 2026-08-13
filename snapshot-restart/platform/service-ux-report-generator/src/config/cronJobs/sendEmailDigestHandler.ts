import { getExceptionMessage } from '@/library-common-resources/errors/exceptions'
import type { EnvironmentContainer } from '@/src/environment/EnvironmentContainer'

export function createSendEmailDigestHandler(
  environment: EnvironmentContainer
) {
  return async () => {
    const logger = environment.getEnvironment().logger

    logger.info({
      message: 'Send email digest job started',
      metadata: { jobId: 'send-email-digest' }
    })

    try {
      // TODO: Implement email digest logic
      // 1. Query for users who need digests
      // 2. Generate reports/summaries
      // 3. Send via SendGrid

      logger.info({
        message: 'Email digest job completed successfully',
        metadata: { jobId: 'send-email-digest' }
      })
    } catch (error) {
      logger.error({
        message: 'Email digest job failed',
        metadata: {
          jobId: 'send-email-digest',
          error: getExceptionMessage(error)
        }
      })
      throw error
    }
  }
}
