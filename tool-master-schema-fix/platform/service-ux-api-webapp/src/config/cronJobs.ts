import type { CronDomain } from '@/library-common-resources/validators/domains/Cron'
import { createCleanupOrphanClaimServicesHandler } from '@/src/config/cronJobs/cleanupOrphanClaimServicesHandler'
import { createCleanupOrphanConnectionsHandler } from '@/src/config/cronJobs/cleanupOrphanConnectionsHandler'
import { createCleanupOrphanContractResourcesHandler } from '@/src/config/cronJobs/cleanupOrphanContractResourcesHandler'
import { createCleanupOrphanOrganizationReferencesHandler } from '@/src/config/cronJobs/cleanupOrphanOrganizationReferencesHandler'
import type { EnvironmentContainer } from '@/src/environment/EnvironmentContainer'
import { createBackfillContractDisplayNamesHandler } from './cronJobs/backfillContractDisplayNamesHandler'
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
   * Backfill contract display names job
   * Runs every hour to persist missing payer, organization, and contract names.
   */
  backfillContractDisplayNames(): CronDomain.CronJobDefinition {
    return {
      jobId: 'backfill-contract-display-names',
      name: 'Backfill Contract Display Names',
      cronExpression: '0 * * * *', // Runs every hour
      enabled: true,
      timezone: 'UTC',
      description:
        'Persists missing payer_name, organization_names, and contract_name fields for TruePay contracts and standard charges',
      handler: createBackfillContractDisplayNamesHandler(this.environment)
    }
  }

  /**
   * Cleanup orphan organizations job
   * Runs every 6 hours to remove stale organization references across the system.
   */
  cleanupOrphanOrganizations(): CronDomain.CronJobDefinition {
    return {
      jobId: 'cleanup-orphan-organizations',
      name: 'Cleanup Orphan Organizations',
      cronExpression: '0 */6 * * *', // Runs every 6 hours
      enabled: true,
      timezone: 'UTC',
      description:
        'Removes deleted organization IDs from all documents across the system to keep data clean and consistent',
      handler: createCleanupOrphanOrganizationReferencesHandler(
        this.environment
      )
    }
  }

  /* Cleanup orphan claim services job.
   * Runs every 6 hours to remove service-line documents whose parent claim or
   * organization no longer exists.
   */
  cleanupOrphanClaimServices(): CronDomain.CronJobDefinition {
    return {
      jobId: 'cleanup-orphan-claim-services',
      name: 'Cleanup Orphan Claim Services',
      cronExpression: '0 */6 * * *', // Runs every 6 hours
      enabled: true,
      timezone: 'UTC',
      description:
        'Deletes claim service documents whose parent claim or organization no longer exists',
      handler: createCleanupOrphanClaimServicesHandler(this.environment)
    }
  }

  /**
   * Cleanup orphan connections job
   * Runs every 6 hours to remove connections not referenced by any organization
   */
  cleanupOrphanConnections(): CronDomain.CronJobDefinition {
    return {
      jobId: 'cleanup-orphan-connections',
      name: 'Cleanup Orphan Connections',
      cronExpression: '0 */6 * * *', // Runs every 6 hours
      enabled: true,
      timezone: 'UTC',
      description:
        'Deletes connections from the system that are not referenced by any organization',
      handler: createCleanupOrphanConnectionsHandler(this.environment)
    }
  }

  /**
   * Cleanup orphan contract resources job
   * Runs every 6 hours to remove contract child docs whose parent contract no longer exists
   */
  cleanupOrphanContractResources(): CronDomain.CronJobDefinition {
    return {
      jobId: 'cleanup-orphan-contract-resources',
      name: 'Cleanup Orphan Contract Resources',
      cronExpression: '0 */6 * * *', // Runs every 6 hours
      enabled: true,
      timezone: 'UTC',
      description:
        'Deletes orphaned standard charges, provisions, and modifiers whose parent contract no longer exists',
      handler: createCleanupOrphanContractResourcesHandler(this.environment)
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
      this.backfillContractDisplayNames(),
      this.cleanupOrphanOrganizations(),
      this.cleanupOrphanClaimServices(),
      this.cleanupOrphanContractResources(),
      this.cleanupOrphanConnections(),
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
