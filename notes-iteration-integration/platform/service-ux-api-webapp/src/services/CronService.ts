import { CronExpressionParser } from 'cron-parser'
import type { ScheduledTask } from 'node-cron'
import * as cron from 'node-cron'
import { getExceptionMessage } from '@/library-common-resources/errors/exceptions'
import type { CronDomain } from '@/library-common-resources/validators/domains/Cron'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'
import type { CronLeaderElectionService } from '@/src/services/CronLeaderElectionService'

/**
 * CronService manages scheduled jobs using node-cron.
 * Jobs are defined in code, with schedules and execution history tracked in ElasticSearch.
 *
 * Leader Election:
 * - When running in multi-pod environments, only the leader pod executes cron jobs
 * - Leader election is managed via CronLeaderElectionService using ElasticSearch
 * - Can be disabled via CRON_LEADER_ELECTION_ENABLED=false for single-pod or local dev
 */
export class CronService extends BaseEnvironment {
  // Private properties
  private _jobs: Map<string, ScheduledTask> = new Map()
  private _jobDefinitions: Map<string, CronDomain.CronJobDefinition> = new Map()
  private _isInitialized = false
  private _leaderElectionService?: CronLeaderElectionService

  private get _CRON_SCHEDULES_INDEX(): string {
    return this.appConfigEntity.getEsIndex('ux_api_cron_job_schedules')
  }

  private get _CRON_EXECUTIONS_INDEX(): string {
    return this.appConfigEntity.getEsIndex('ux_api_cron_job_executions')
  }

  /**
   * Public API Methods
   */

  /**
   * Register a cron job definition
   */
  registerJob(jobDef: CronDomain.CronJobDefinition): void {
    if (this._isInitialized) {
      throw new Error('Cannot register jobs after service has been initialized')
    }

    if (this._jobDefinitions.has(jobDef.jobId)) {
      this.logger.warn({
        message: 'Cron job already registered, skipping',
        metadata: { jobId: jobDef.jobId }
      })
      return
    }

    this._jobDefinitions.set(jobDef.jobId, jobDef)
    this.logger.info({
      message: 'Cron job registered',
      metadata: {
        jobId: jobDef.jobId,
        name: jobDef.name,
        cronExpression: jobDef.cronExpression,
        enabled: jobDef.enabled
      }
    })
  }

  /**
   * Initialize the cron service - load schedules from ES and start enabled jobs
   */
  async initialize(): Promise<void> {
    if (this._isInitialized) {
      this.logger.warn({ message: 'CronService already initialized' })
      return
    }

    // Check if cron is enabled
    if (!this.appConfig.cron.enabled) {
      this.logger.info({
        message: 'CronService disabled via configuration',
        metadata: { cronEnabled: false }
      })
      this._isInitialized = true
      return
    }

    this.logger.info({
      message: 'Initializing CronService',
      metadata: {
        registeredJobs: this._jobDefinitions.size,
        leaderElectionEnabled: this.appConfig.cron.leaderElectionEnabled
      }
    })

    try {
      // Initialize leader election if enabled
      if (this.appConfig.cron.leaderElectionEnabled) {
        this._leaderElectionService =
          this.environmentContainer.cronLeaderElectionService

        // Attempt to become leader
        const isLeader = await this._leaderElectionService.tryBecomeLeader()

        if (!isLeader) {
          this.logger.info({
            message:
              'CronService initialized but not leader - jobs will not run',
            metadata: {
              leaderId: this._leaderElectionService.getLeaderId(),
              hostname: this._leaderElectionService.getHostname()
            }
          })
          this._isInitialized = true
          // Start leadership monitoring - will start jobs if we become leader
          this._leaderElectionService.startLeadershipRenewal(
            this._onBecomeLeader.bind(this)
          )
          return
        }

        // Start leadership renewal heartbeat
        this._leaderElectionService.startLeadershipRenewal()

        this.logger.info({
          message: 'CronService is leader - starting jobs',
          metadata: {
            leaderId: this._leaderElectionService.getLeaderId(),
            hostname: this._leaderElectionService.getHostname()
          }
        })
      }

      // Sync job schedules to ElasticSearch
      await this._syncJobSchedules()

      // Start all enabled jobs
      for (const [jobId, jobDef] of this._jobDefinitions) {
        if (jobDef.enabled) {
          this._startJob(jobId)
        }
      }

      this._isInitialized = true
      this.logger.info({
        message: 'CronService initialized successfully',
        metadata: {
          totalJobs: this._jobDefinitions.size,
          activeJobs: this._jobs.size,
          isLeader: this._leaderElectionService?.isLeader() ?? true
        }
      })
    } catch (error) {
      this.logger.error({
        message: 'Failed to initialize CronService',
        metadata: {
          error: getExceptionMessage(error)
        }
      })
      throw error
    }
  }

  /**
   * Stop a specific job
   */
  stopJob(jobId: string): void {
    const scheduledTask = this._jobs.get(jobId)
    if (!scheduledTask) {
      this.logger.warn({
        message: 'Cannot stop job - not running',
        metadata: { jobId }
      })
      return
    }

    scheduledTask.stop()
    this._jobs.delete(jobId)

    this.logger.info({
      message: 'Cron job stopped',
      metadata: { jobId }
    })
  }

  /**
   * Stop all running jobs - used during graceful shutdown
   */
  async shutdown(): Promise<void> {
    this.logger.info({
      message: 'Shutting down CronService',
      metadata: { activeJobs: this._jobs.size }
    })

    for (const [jobId, scheduledTask] of this._jobs) {
      try {
        scheduledTask.stop()
        this.logger.info({
          message: 'Stopped cron job during shutdown',
          metadata: { jobId }
        })
      } catch (error) {
        this.logger.error({
          message: 'Error stopping cron job during shutdown',
          metadata: {
            jobId,
            error: getExceptionMessage(error)
          }
        })
      }
    }

    this._jobs.clear()
    this._isInitialized = false

    // Release leadership if we have it
    if (this._leaderElectionService) {
      await this._leaderElectionService.stopLeadershipRenewal()
    }

    this.logger.info({ message: 'CronService shutdown complete' })
  }

  /**
   * Get status of all registered jobs
   */
  getJobsStatus(): Array<{
    jobId: string
    name: string
    enabled: boolean
    running: boolean
    cronExpression: string
  }> {
    return Array.from(this._jobDefinitions.values()).map(jobDef => ({
      jobId: jobDef.jobId,
      name: jobDef.name,
      enabled: jobDef.enabled,
      running: this._jobs.has(jobDef.jobId),
      cronExpression: jobDef.cronExpression
    }))
  }

  /**
   * Get a specific cron job instance (useful for testing)
   */
  getCronJob(jobId: string): ScheduledTask | undefined {
    return this._jobs.get(jobId)
  }

  /**
   * Private Implementation
   */

  /**
   * Callback invoked when this pod becomes the leader
   */
  private async _onBecomeLeader(): Promise<void> {
    this.logger.info({
      message: 'Pod became leader - starting cron jobs',
      metadata: {
        leaderId: this._leaderElectionService?.getLeaderId(),
        hostname: this._leaderElectionService?.getHostname()
      }
    })

    try {
      // Sync job schedules to ElasticSearch
      await this._syncJobSchedules()

      // Start all enabled jobs
      for (const [jobId, jobDef] of this._jobDefinitions) {
        if (jobDef.enabled && !this._jobs.has(jobId)) {
          this._startJob(jobId)
        }
      }

      this.logger.info({
        message: 'Started cron jobs after becoming leader',
        metadata: {
          activeJobs: this._jobs.size
        }
      })
    } catch (error) {
      this.logger.error({
        message: 'Failed to start jobs after becoming leader',
        metadata: {
          error: getExceptionMessage(error)
        }
      })
    }
  }

  /**
   * Start a specific job
   */
  private _startJob(jobId: string): void {
    const jobDef = this._jobDefinitions.get(jobId)
    if (!jobDef) {
      this.logger.error({
        message: 'Cannot start job - definition not found',
        metadata: { jobId }
      })
      return
    }

    // Check if job is already running
    if (this._jobs.has(jobId)) {
      this.logger.warn({
        message: 'Job already running',
        metadata: { jobId }
      })
      return
    }

    try {
      const scheduledTask = cron.schedule(
        jobDef.cronExpression,
        async () => {
          await this._executeJob(jobId)
        },
        {
          timezone: jobDef.timezone
        }
      )

      // Start the task
      scheduledTask.start()

      this._jobs.set(jobId, scheduledTask)

      this.logger.info({
        message: 'Cron job started',
        metadata: {
          jobId,
          name: jobDef.name,
          cronExpression: jobDef.cronExpression,
          timezone: jobDef.timezone
        }
      })
    } catch (error) {
      this.logger.error({
        message: 'Failed to start cron job',
        metadata: {
          jobId,
          error: getExceptionMessage(error)
        }
      })
    }
  }

  /**
   * Execute a job with error handling and logging
   */
  private async _executeJob(jobId: string): Promise<void> {
    const jobDef = this._jobDefinitions.get(jobId)
    if (!jobDef) {
      this.logger.error({
        message: 'Cannot execute job - definition not found',
        metadata: { jobId }
      })
      return
    }

    const startTime = Date.now()
    const startedAt = new Date().toISOString()

    this.logger.info({
      message: 'Cron job execution started',
      metadata: { jobId, name: jobDef.name }
    })

    // Create execution record
    const executionId = `${jobId}-${Date.now()}`
    const execution: CronDomain.CronJobExecution = {
      jobId,
      jobName: jobDef.name,
      startedAt,
      status: 'running',
      executionCount: 1
    }

    try {
      // Store initial execution record
      await this._saveExecutionRecord(executionId, execution)

      // Execute the job handler
      await jobDef.handler()

      const durationMs = Date.now() - startTime
      const completedAt = new Date().toISOString()

      // Update execution record with success
      execution.status = 'success'
      execution.completedAt = completedAt
      execution.durationMs = durationMs

      await this._saveExecutionRecord(executionId, execution)

      // Update job schedule with last run info
      await this._updateJobScheduleAfterExecution(jobId, completedAt)

      this.logger.info({
        message: 'Cron job execution completed successfully',
        metadata: {
          jobId,
          name: jobDef.name,
          durationMs
        }
      })
    } catch (error) {
      const durationMs = Date.now() - startTime
      const completedAt = new Date().toISOString()
      const errorMessage = getExceptionMessage(error)

      // Update execution record with failure
      execution.status = 'failed'
      execution.completedAt = completedAt
      execution.durationMs = durationMs
      execution.error = errorMessage

      await this._saveExecutionRecord(executionId, execution)
      await this._updateJobScheduleAfterExecution(jobId, completedAt)

      this.logger.error({
        message: 'Cron job execution failed',
        metadata: {
          jobId,
          name: jobDef.name,
          durationMs,
          error: errorMessage
        }
      })
    }
  }

  /**
   * Save execution record to ElasticSearch
   */
  private async _saveExecutionRecord(
    executionId: string,
    execution: CronDomain.CronJobExecution
  ): Promise<void> {
    try {
      await this.environment.dataService.createOrUpdateDocument(
        this._CRON_EXECUTIONS_INDEX,
        executionId,
        execution
      )
    } catch (error) {
      this.logger.error({
        message: 'Failed to save cron execution record',
        metadata: {
          executionId,
          error: getExceptionMessage(error)
        }
      })
    }
  }

  /**
   * Sync job schedules to ElasticSearch
   */
  private async _syncJobSchedules(): Promise<void> {
    const now = new Date().toISOString()

    for (const [jobId, jobDef] of this._jobDefinitions) {
      try {
        // Check if schedule exists
        let schedule: CronDomain.CronJobSchedule | null = null
        try {
          const response = await this.environment.dataService.getDocument(
            this._CRON_SCHEDULES_INDEX,
            jobId
          )
          // Extract properties from ElasticSearch response structure
          schedule = response.properties || response
        } catch (error) {
          // Document doesn't exist, will create new one
        }

        const scheduleData: CronDomain.CronJobSchedule = {
          jobId,
          name: jobDef.name,
          cronExpression: jobDef.cronExpression,
          enabled: jobDef.enabled,
          timezone: jobDef.timezone,
          description: jobDef.description,
          lastRunAt: schedule?.lastRunAt,
          nextRunAt: this._calculateNextRun(jobDef),
          totalExecutions: schedule?.totalExecutions || 0,
          createdAt: schedule?.createdAt || now,
          updatedAt: schedule?.updatedAt || now // Only set on creation or definition change
        }

        // Check if job definition has changed
        const definitionChanged =
          !schedule ||
          schedule.name !== jobDef.name ||
          schedule.cronExpression !== jobDef.cronExpression ||
          schedule.enabled !== jobDef.enabled ||
          schedule.timezone !== jobDef.timezone ||
          schedule.description !== jobDef.description

        if (definitionChanged) {
          scheduleData.updatedAt = now
        }

        await this.environment.dataService.createOrUpdateDocument(
          this._CRON_SCHEDULES_INDEX,
          jobId,
          scheduleData
        )
      } catch (error) {
        this.logger.error({
          message: 'Failed to sync job schedule',
          metadata: {
            jobId,
            error: getExceptionMessage(error)
          }
        })
      }
    }
  }

  /**
   * Update job schedule after execution
   */
  private async _updateJobScheduleAfterExecution(
    jobId: string,
    lastRunAt: string
  ): Promise<void> {
    try {
      const response = await this.environment.dataService.getDocument(
        this._CRON_SCHEDULES_INDEX,
        jobId
      )

      // Extract properties from ElasticSearch response structure
      const schedule = response.properties || response

      const jobDef = this._jobDefinitions.get(jobId)
      if (!jobDef) return

      schedule.lastRunAt = lastRunAt
      schedule.nextRunAt = this._calculateNextRun(jobDef)
      schedule.totalExecutions = (schedule.totalExecutions || 0) + 1
      // Don't update updatedAt - it tracks definition changes, not executions

      await this.environment.dataService.createOrUpdateDocument(
        this._CRON_SCHEDULES_INDEX,
        jobId,
        schedule
      )
    } catch (error) {
      this.logger.error({
        message: 'Failed to update job schedule after execution',
        metadata: {
          jobId,
          error: getExceptionMessage(error)
        }
      })
    }
  }

  /**
   * Calculate next run time for a job using proper cron expression parsing
   */
  private _calculateNextRun(jobDef: CronDomain.CronJobDefinition): string {
    try {
      const cronIterator = CronExpressionParser.parse(jobDef.cronExpression, {
        tz: jobDef.timezone,
        currentDate: new Date()
      })

      const nextDate = cronIterator.next()
      if (!nextDate) {
        throw new Error(
          'Failed to calculate next run date from cron expression'
        )
      }

      const isoString = nextDate.toISOString()
      if (!isoString) {
        throw new Error('Failed to convert next run date to ISO string')
      }

      return isoString
    } catch (error) {
      this.logger.error({
        message: 'Failed to calculate next run time for cron job',
        metadata: {
          jobId: jobDef.jobId,
          cronExpression: jobDef.cronExpression,
          timezone: jobDef.timezone,
          error: getExceptionMessage(error)
        }
      })

      // Fallback: return 1 hour from now
      const fallback = new Date()
      fallback.setHours(fallback.getHours() + 1)
      return fallback.toISOString()
    }
  }
}
