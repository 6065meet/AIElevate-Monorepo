import type { CronDomain } from '@/library-common-resources/validators/domains/Cron'
import type { EnvironmentContainer } from '@/src/environment/EnvironmentContainer'
import { createCheckOrganizationConnectionsHandler } from './cronJobs/checkOrganizationConnectionsHandler'
import { createCleanupStalledContractsHandler } from './cronJobs/cleanupStalledContractsHandler'
import { createExpireContractsHandler } from './cronJobs/expireContractsHandler'

/**
 * CronJobRegistry - Central registry for all cron jobs.
 *
 * To add a new job:
 * 1. Create a handler file in config/cronJobs/ (if handler logic is complex)
 * 2. Create a method that returns CronJobDefinition with that jobId
 * 3. Add the method call to the getAllJobs() array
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
      handler: createExpireContractsHandler(this.environment)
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
      handler: createCleanupStalledContractsHandler(this.environment)
    }
  }

  /**
   * Check organization connections job
   * Runs every 15 minutes to validate connection status for all organizations
   */
  checkOrganizationConnections(): CronDomain.CronJobDefinition {
    return {
      jobId: 'check-organization-connections',
      name: 'Check Organization Connections',
      cronExpression: '*/15 * * * *', // Runs every 15 minutes
      enabled: true,
      timezone: 'UTC',
      description:
        'Checks connection status for all organizations by testing each configured connection',
      handler: createCheckOrganizationConnectionsHandler(this.environment)
    }
  }

  /**
   * Returns all registered job definitions.
   * Jobs must be explicitly added to this array.
   */
  getAllJobs(): CronDomain.CronJobDefinition[] {
    return [
      this.expireContracts(),
      this.cleanupStalledContracts(),
      this.checkOrganizationConnections()
    ]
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
