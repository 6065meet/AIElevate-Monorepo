import type { CronDomain } from '@/library-common-resources/validators/domains/Cron'
import type { EnvironmentContainer } from '@/src/environment/EnvironmentContainer'
import { createCleanupEmailDigestPreviewHandler } from './cronJobs/cleanupEmailDigestPreviewHandler'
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
      cronExpression: '*/15 * * * *', // Sweep every 15 minutes for due schedulers
      enabled: true,
      timezone: 'UTC',
      description:
        'Sweeps active email digest schedulers and executes any that are due based on next_send_date',
      handler: createSendEmailDigestHandler(this.environment)
    }
  }

  /**
   * Cleanup preview schedulers and associated reports
   * Runs every Saturday at 1:00 AM UTC
   */
  cleanupEmailDigestPreview(): CronDomain.CronJobDefinition {
    return {
      jobId: 'cleanup-email-digest-preview',
      name: 'Cleanup Email Digest Preview',
      cronExpression: '0 1 * * 6',
      enabled: true,
      timezone: 'UTC',
      description:
        'Deletes inactive PREVIEW schedulers and associated reports from email digest indices',
      handler: createCleanupEmailDigestPreviewHandler(this.environment)
    }
  }

  /**
   * Returns all registered job definitions.
   * Jobs must be explicitly added to this array.
   */
  getAllJobs(): CronDomain.CronJobDefinition[] {
    return [this.sendEmailDigest(), this.cleanupEmailDigestPreview()]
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
