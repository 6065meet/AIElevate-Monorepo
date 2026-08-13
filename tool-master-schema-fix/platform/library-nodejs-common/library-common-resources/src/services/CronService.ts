import { CronExpressionParser } from 'cron-parser'
import type { ScheduledTask } from 'node-cron'
import * as cron from 'node-cron'
import { getExceptionMessage, NotFoundError } from '../errors/exceptions'
import type { Logger } from '../types/Logger'
import type { CronDomain } from '../validators/domains/Cron'
import type { CronLeaderElectionService } from './CronLeaderElectionService'
import type { DataService } from './DataService'

export interface CronServiceOptions {
  serviceName: string
  dataService: DataService
  logger: Logger
  getEsIndex: (index: string) => string
  cronEnabled: boolean
  leaderElectionEnabled: boolean
  leaderElectionService?: CronLeaderElectionService
}

/**
 * CronService manages scheduled jobs using node-cron.
 * Jobs are defined in code, with schedules and execution history tracked in ElasticSearch.
 *
 * Leader Election:
 * - When running in multi-pod environments, only the leader pod executes cron jobs
 * - Leader election is managed via CronLeaderElectionService using ElasticSearch
 * - Can be disabled via CRON_LEADER_ELECTION_ENABLED=false for single-pod or local dev
 *
 * Service Isolation:
 * - Each service has its own leader election and cron job schedules
 * - Jobs are scoped by service property to allow independent scaling and management
 */
export class CronService {
  // Private properties
  private readonly _serviceName: string
  private readonly _dataService: DataService
  private readonly _logger: Logger
  private readonly _getEsIndex: (index: string) => string
  private readonly _cronEnabled: boolean
  private readonly _leaderElectionEnabled: boolean
  private _leaderElectionService?: CronLeaderElectionService
  private _jobs: Map<string, ScheduledTask> = new Map()
  private _jobDefinitions: Map<string, CronDomain.CronJobDefinition> = new Map()
  private _isInitialized = false

  private static readonly _DEFAULT_EXECUTE_JOB_OPTIONS = {
    rethrowOnFailure: false
  }

  private get _CRON_SCHEDULES_INDEX(): string {
    return this._getEsIndex('ux_api_cron_job_schedules')
  }

  private get _CRON_EXECUTIONS_INDEX(): string {
    return this._getEsIndex('ux_api_cron_job_executions')
  }

  constructor(options: CronServiceOptions) {
    this._serviceName = options.serviceName
    this._dataService = options.dataService
    this._logger = options.logger
    this._getEsIndex = options.getEsIndex
    this._cronEnabled = options.cronEnabled
    this._leaderElectionEnabled = options.leaderElectionEnabled
    this._leaderElectionService = options.leaderElectionService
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
      this._logger.warn({
        message: 'Cron job already registered, skipping',
        metadata: { service: this._serviceName, jobId: jobDef.jobId }
      })
      return
    }

    this._jobDefinitions.set(jobDef.jobId, jobDef)
    this._logger.info({
      message: 'Cron job registered',
      metadata: {
        service: this._serviceName,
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
      this._logger.warn({
        message: 'CronService already initialized',
        metadata: { service: this._serviceName }
      })
      return
    }

    // Check if cron is enabled
    if (!this._cronEnabled) {
      this._logger.info({
        message: 'CronService disabled via configuration',
        metadata: { service: this._serviceName, cronEnabled: false }
      })
      this._isInitialized = true
      return
    }

    this._logger.info({
      message: 'Initializing CronService',
      metadata: {
        service: this._serviceName,
        registeredJobs: this._jobDefinitions.size,
        leaderElectionEnabled: this._leaderElectionEnabled
      }
    })

    try {
      // Initialize leader election if enabled
      if (this._leaderElectionEnabled) {
        if (!this._leaderElectionService) {
          throw new Error(
            'Leader election enabled but leaderElectionService not provided'
          )
        }

        // Attempt to become leader
        const isLeader = await this._leaderElectionService.tryBecomeLeader()

        if (!isLeader) {
          this._logger.info({
            message:
              'CronService initialized but not leader - jobs will not run',
            metadata: {
              service: this._serviceName,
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

        this._logger.info({
          message: 'CronService is leader - starting jobs',
          metadata: {
            service: this._serviceName,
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
      this._logger.info({
        message: 'CronService initialized successfully',
        metadata: {
          service: this._serviceName,
          totalJobs: this._jobDefinitions.size,
          activeJobs: this._jobs.size,
          isLeader: this._leaderElectionService?.isLeader() ?? true
        }
      })
    } catch (error) {
      this._logger.error({
        message: 'Failed to initialize CronService',
        metadata: {
          service: this._serviceName,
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
      this._logger.warn({
        message: 'Cannot stop job - not running',
        metadata: { service: this._serviceName, jobId }
      })
      return
    }

    scheduledTask.stop()
    this._jobs.delete(jobId)

    this._logger.info({
      message: 'Cron job stopped',
      metadata: { service: this._serviceName, jobId }
    })
  }

  /**
   * Stop all running jobs - used during graceful shutdown
   */
  async shutdown(): Promise<void> {
    this._logger.info({
      message: 'Shutting down CronService',
      metadata: { service: this._serviceName, activeJobs: this._jobs.size }
    })

    for (const [jobId, scheduledTask] of this._jobs) {
      try {
        scheduledTask.stop()
        this._logger.info({
          message: 'Stopped cron job during shutdown',
          metadata: { service: this._serviceName, jobId }
        })
      } catch (error) {
        this._logger.error({
          message: 'Error stopping cron job during shutdown',
          metadata: {
            service: this._serviceName,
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

    this._logger.info({
      message: 'CronService shutdown complete',
      metadata: { service: this._serviceName }
    })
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
   * Execute a registered cron job immediately by ID
   */
  async runJobNow(jobId: string): Promise<void> {
    const jobDef = this._jobDefinitions.get(jobId)

    if (!jobDef) {
      throw new Error(`Cron job with ID ${jobId} not found`)
    }

    if (!jobDef.enabled) {
      throw new Error(`Cron job with ID ${jobId} is disabled`)
    }

    this._logger.info({
      message: 'Manual cron job execution requested',
      metadata: {
        service: this._serviceName,
        jobId,
        name: jobDef.name
      }
    })

    await this._executeJob(jobId, { rethrowOnFailure: true })
  }

  /**
   * Private Implementation
   */

  /**
   * Callback invoked when this pod becomes the leader
   */
  private async _onBecomeLeader(): Promise<void> {
    this._logger.info({
      message: 'Pod became leader - starting cron jobs',
      metadata: {
        service: this._serviceName,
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

      this._logger.info({
        message: 'Started cron jobs after becoming leader',
        metadata: {
          service: this._serviceName,
          activeJobs: this._jobs.size
        }
      })
    } catch (error) {
      this._logger.error({
        message: 'Failed to start jobs after becoming leader',
        metadata: {
          service: this._serviceName,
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
      this._logger.error({
        message: 'Cannot start job - definition not found',
        metadata: { service: this._serviceName, jobId }
      })
      return
    }

    // Check if job is already running
    if (this._jobs.has(jobId)) {
      this._logger.warn({
        message: 'Job already running',
        metadata: { service: this._serviceName, jobId }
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

      this._logger.info({
        message: 'Cron job started',
        metadata: {
          service: this._serviceName,
          jobId,
          name: jobDef.name,
          cronExpression: jobDef.cronExpression,
          timezone: jobDef.timezone
        }
      })
    } catch (error) {
      this._logger.error({
        message: 'Failed to start cron job',
        metadata: {
          service: this._serviceName,
          jobId,
          error: getExceptionMessage(error)
        }
      })
    }
  }

  /**
   * Execute a job with error handling and logging
   */
  private async _executeJob(
    jobId: string,
    options: {
      rethrowOnFailure?: boolean
    } = CronService._DEFAULT_EXECUTE_JOB_OPTIONS
  ): Promise<void> {
    const jobDef = this._jobDefinitions.get(jobId)
    if (!jobDef) {
      this._logger.error({
        message: 'Cannot execute job - definition not found',
        metadata: { service: this._serviceName, jobId }
      })
      return
    }

    const startTime = Date.now()
    const startedAt = new Date().toISOString()

    this._logger.info({
      message: 'Cron job execution started',
      metadata: { service: this._serviceName, jobId, name: jobDef.name }
    })

    // Create execution record
    const executionId = `${jobId}-${Date.now()}`
    const execution: CronDomain.CronJobExecution = {
      service: this._serviceName,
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

      this._logger.info({
        message: 'Cron job execution completed successfully',
        metadata: {
          service: this._serviceName,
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

      this._logger.error({
        message: 'Cron job execution failed',
        metadata: {
          service: this._serviceName,
          jobId,
          name: jobDef.name,
          durationMs,
          error: errorMessage
        }
      })

      if (options.rethrowOnFailure) {
        throw error
      }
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
      await this._dataService.createOrUpdateDocument(
        this._CRON_EXECUTIONS_INDEX,
        executionId,
        execution
      )
    } catch (error) {
      this._logger.error({
        message: 'Failed to save cron execution record',
        metadata: {
          service: this._serviceName,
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
          const response = await this._dataService.getDocument(
            this._CRON_SCHEDULES_INDEX,
            `${this._serviceName}_${jobId}`
          )
          // Extract properties from ElasticSearch response structure
          schedule = response.properties || response
        } catch (_error) {
          // Document doesn't exist, will create new one
        }

        const scheduleData: CronDomain.CronJobSchedule = {
          service: this._serviceName,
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

        await this._dataService.createOrUpdateDocument(
          this._CRON_SCHEDULES_INDEX,
          `${this._serviceName}_${jobId}`,
          scheduleData
        )
      } catch (error) {
        this._logger.error({
          message: 'Failed to sync job schedule',
          metadata: {
            service: this._serviceName,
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
    const jobDef = this._jobDefinitions.get(jobId)
    if (!jobDef) return

    const scheduleId = `${this._serviceName}_${jobId}`

    try {
      const response = await this._dataService.getDocument(
        this._CRON_SCHEDULES_INDEX,
        scheduleId
      )

      // Extract properties from ElasticSearch response structure
      const schedule = response.properties || response

      schedule.lastRunAt = lastRunAt
      schedule.nextRunAt = this._calculateNextRun(jobDef)
      schedule.totalExecutions = (schedule.totalExecutions || 0) + 1
      // Don't update updatedAt - it tracks definition changes, not executions

      await this._dataService.createOrUpdateDocument(
        this._CRON_SCHEDULES_INDEX,
        scheduleId,
        schedule
      )
    } catch (error) {
      const errorMessage = getExceptionMessage(error)
      const isNotFoundError =
        error instanceof NotFoundError ||
        errorMessage.toLowerCase().includes('not found')

      if (isNotFoundError) {
        const now = new Date().toISOString()

        try {
          await this._dataService.createOrUpdateDocument(
            this._CRON_SCHEDULES_INDEX,
            scheduleId,
            {
              service: this._serviceName,
              jobId,
              name: jobDef.name,
              cronExpression: jobDef.cronExpression,
              enabled: jobDef.enabled,
              timezone: jobDef.timezone,
              description: jobDef.description,
              lastRunAt,
              nextRunAt: this._calculateNextRun(jobDef),
              totalExecutions: 1,
              createdAt: now,
              updatedAt: now
            }
          )

          this._logger.info({
            message: 'Created missing job schedule after execution',
            metadata: {
              service: this._serviceName,
              jobId,
              scheduleId,
              index: this._CRON_SCHEDULES_INDEX
            }
          })

          return
        } catch (createError) {
          this._logger.error({
            message: 'Failed to create missing job schedule after execution',
            metadata: {
              service: this._serviceName,
              jobId,
              error: getExceptionMessage(createError)
            }
          })

          return
        }
      }

      this._logger.error({
        message: 'Failed to update job schedule after execution',
        metadata: {
          service: this._serviceName,
          jobId,
          error: errorMessage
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
      this._logger.error({
        message: 'Failed to calculate next run time for cron job',
        metadata: {
          service: this._serviceName,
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
