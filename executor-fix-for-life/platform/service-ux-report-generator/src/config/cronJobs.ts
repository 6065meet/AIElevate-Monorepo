import type { CronDomain } from '@/library-common-resources/validators/domains/Cron'
import type { EnvironmentContainer } from '@/src/environment/EnvironmentContainer'
import { createSendEmailDigestHandler } from './cronJobs/sendEmailDigestHandler'

/**
 * CronJobRegistry - Central registry for all cron jobs in service-ux-report-generator.
 *
 * To add a new job:
 * 1. Create a handler file in config/cronJobs/ (if handler logic is complex)
 * 2. Create a method that returns CronJobDefinition with that jobId
 * 3. Add the method call to the getAllJobs() array
 */
export class CronJobRegistry {
  constructor(private environment: EnvironmentContainer) {}

  /**
   * Send email digest job
   * Runs daily to send scheduled email digests
   */
  sendEmailDigest(): CronDomain.CronJobDefinition {
    return {
      jobId: 'send-email-digest',
      name: 'Send Email Digest',
      cronExpression: '0 8 * * *', // Runs daily at 8 AM
      enabled: true,
      timezone: 'America/New_York',
      description:
        'Sends scheduled email digests to users with report summaries',
      handler: createSendEmailDigestHandler(this.environment)
    }
  }

  /**
   * Returns all registered job definitions.
   * Jobs must be explicitly added to this array.
   */
  getAllJobs(): CronDomain.CronJobDefinition[] {
    return [this.sendEmailDigest()]
  }
}

/**
 * Register all cron jobs with the CronService
 */
export function registerAllCronJobs(environment: EnvironmentContainer): void {
  const registry = new CronJobRegistry(environment)
  const jobs = registry.getAllJobs()

  for (const jobDefinition of jobs) {
    environment.cronService.registerJob(jobDefinition)
  }
}
