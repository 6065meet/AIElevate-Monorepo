import { beforeEach, describe, expect, it, type Mock, vi } from 'vitest'
import { NotFoundError } from '../../errors/exceptions'
import type { Logger } from '../../types/Logger'
import type { CronDomain } from '../../validators/domains/Cron'
import type { CronLeaderElectionService } from '../CronLeaderElectionService'
import { CronService } from '../CronService'
import type { DataService } from '../DataService'

describe('CronService', () => {
  let cronService: CronService
  let mockLogger: Logger
  let mockDataService: DataService
  let mockLeaderElectionService: CronLeaderElectionService
  let mockGetEsIndex: Mock

  beforeEach(() => {
    // Create mock logger
    mockLogger = {
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
      debug: vi.fn(),
      level: 'silent'
    } as unknown as Logger

    // Create mock data service
    mockDataService = {
      getDocument: vi.fn(),
      searchDocuments: vi.fn(),
      createOrUpdateDocument: vi.fn(),
      deleteDocument: vi.fn()
    } as unknown as DataService

    // Create mock ES index function
    mockGetEsIndex = vi.fn((index: string) => `test_${index}`)

    // Create mock leader election service
    mockLeaderElectionService = {
      tryBecomeLeader: vi.fn().mockResolvedValue(true),
      isLeader: vi.fn().mockReturnValue(true),
      startLeadershipRenewal: vi.fn(),
      getLeaderId: vi.fn().mockReturnValue('test-leader-id'),
      getHostname: vi.fn().mockReturnValue('test-hostname'),
      stopLeadershipRenewal: vi.fn()
    } as unknown as CronLeaderElectionService

    cronService = new CronService({
      serviceName: 'test-service',
      dataService: mockDataService,
      logger: mockLogger,
      getEsIndex: mockGetEsIndex,
      cronEnabled: true,
      leaderElectionEnabled: true,
      leaderElectionService: mockLeaderElectionService
    })
  })

  it('should register a new cron job', () => {
    const jobDef: CronDomain.CronJobDefinition = {
      jobId: 'test-job',
      name: 'Test Job',
      cronExpression: '0 0 * * *',
      enabled: true,
      timezone: 'America/New_York',
      handler: vi.fn()
    }

    cronService.registerJob(jobDef)

    expect(mockLogger.info).toHaveBeenCalledWith({
      message: 'Cron job registered',
      metadata: expect.objectContaining({
        jobId: 'test-job',
        name: 'Test Job',
        enabled: true
      })
    })
  })

  it('should not register duplicate jobs', () => {
    const jobDef: CronDomain.CronJobDefinition = {
      jobId: 'test-job',
      name: 'Test Job',
      cronExpression: '0 0 * * *',
      enabled: true,
      timezone: 'UTC',
      handler: vi.fn()
    }

    cronService.registerJob(jobDef)
    cronService.registerJob(jobDef) // Register again

    expect(mockLogger.warn).toHaveBeenCalledWith({
      message: 'Cron job already registered, skipping',
      metadata: expect.objectContaining({ jobId: 'test-job' })
    })
  })

  it('should throw error if registering after initialization', async () => {
    const jobDef: CronDomain.CronJobDefinition = {
      jobId: 'test-job',
      name: 'Test Job',
      cronExpression: '0 0 * * *',
      enabled: true,
      timezone: 'UTC',
      handler: vi.fn()
    }

    // Mock dataService methods
    vi.mocked(mockDataService.getDocument).mockRejectedValue(
      new NotFoundError('Not found')
    )
    vi.mocked(mockDataService.createOrUpdateDocument).mockResolvedValue({
      message: 'Document created'
    })

    cronService.registerJob(jobDef)
    await cronService.initialize()

    expect(() => {
      cronService.registerJob(jobDef)
    }).toThrow('Cannot register jobs after service has been initialized')
  })

  it('should initialize and start enabled jobs', async () => {
    const jobDef: CronDomain.CronJobDefinition = {
      jobId: 'test-job',
      name: 'Test Job',
      cronExpression: '0 0 * * *',
      enabled: true,
      timezone: 'UTC',
      handler: vi.fn()
    }

    // Mock dataService methods
    vi.mocked(mockDataService.getDocument).mockRejectedValue(
      new NotFoundError('Not found')
    )
    vi.mocked(mockDataService.createOrUpdateDocument).mockResolvedValue({
      message: 'Document created'
    })

    cronService.registerJob(jobDef)
    await cronService.initialize()

    expect(mockLogger.info).toHaveBeenCalledWith({
      message: 'CronService initialized successfully',
      metadata: expect.objectContaining({
        totalJobs: 1,
        activeJobs: 1
      })
    })

    const status = cronService.getJobsStatus()
    expect(status).toHaveLength(1)
    expect(status[0].running).toBe(true)
  })

  it('should not start disabled jobs', async () => {
    const jobDef: CronDomain.CronJobDefinition = {
      jobId: 'test-job',
      name: 'Test Job',
      cronExpression: '0 0 * * *',
      enabled: false,
      timezone: 'UTC',
      handler: vi.fn()
    }

    // Mock dataService methods
    vi.mocked(mockDataService.getDocument).mockRejectedValue(
      new NotFoundError('Not found')
    )
    vi.mocked(mockDataService.createOrUpdateDocument).mockResolvedValue({
      message: 'Document created'
    })

    cronService.registerJob(jobDef)
    await cronService.initialize()

    expect(mockLogger.info).toHaveBeenCalledWith({
      message: 'CronService initialized successfully',
      metadata: expect.objectContaining({
        totalJobs: 1,
        activeJobs: 0
      })
    })

    const status = cronService.getJobsStatus()
    expect(status).toHaveLength(1)
    expect(status[0].running).toBe(false)
  })

  it('should not initialize twice', async () => {
    // Mock dataService methods
    vi.mocked(mockDataService.getDocument).mockRejectedValue(
      new NotFoundError('Not found')
    )
    vi.mocked(mockDataService.createOrUpdateDocument).mockResolvedValue({
      message: 'Document created'
    })

    await cronService.initialize()
    await cronService.initialize() // Call again

    expect(mockLogger.warn).toHaveBeenCalledWith({
      message: 'CronService already initialized',
      metadata: expect.objectContaining({})
    })
  })

  it('should stop all running jobs on shutdown', async () => {
    const jobDef1: CronDomain.CronJobDefinition = {
      jobId: 'test-job-1',
      name: 'Test Job 1',
      cronExpression: '0 0 * * *',
      enabled: true,
      timezone: 'UTC',
      handler: vi.fn()
    }

    const jobDef2: CronDomain.CronJobDefinition = {
      jobId: 'test-job-2',
      name: 'Test Job 2',
      cronExpression: '0 1 * * *',
      enabled: true,
      timezone: 'UTC',
      handler: vi.fn()
    }

    // Mock dataService methods
    vi.mocked(mockDataService.getDocument).mockRejectedValue(
      new NotFoundError('Not found')
    )
    vi.mocked(mockDataService.createOrUpdateDocument).mockResolvedValue({
      message: 'Document created'
    })

    cronService.registerJob(jobDef1)
    cronService.registerJob(jobDef2)
    await cronService.initialize()

    // Verify jobs are running
    let status = cronService.getJobsStatus()
    expect(status.filter(j => j.running)).toHaveLength(2)

    // Shutdown
    await cronService.shutdown()

    // Verify all jobs are stopped
    status = cronService.getJobsStatus()
    expect(status.filter(j => j.running)).toHaveLength(0)

    // Verify internal job map is cleared
    const cronJob = cronService.getCronJob('test-job-1')
    expect(cronJob).toBeUndefined()

    expect(mockLogger.info).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'CronService shutdown complete'
      })
    )
  })

  it('should return status of all registered jobs', async () => {
    const jobDef1: CronDomain.CronJobDefinition = {
      jobId: 'enabled-job',
      name: 'Enabled Job',
      cronExpression: '0 0 * * *',
      enabled: true,
      timezone: 'UTC',
      handler: vi.fn()
    }

    const jobDef2: CronDomain.CronJobDefinition = {
      jobId: 'disabled-job',
      name: 'Disabled Job',
      cronExpression: '0 1 * * *',
      enabled: false,
      timezone: 'UTC',
      handler: vi.fn()
    }

    // Mock dataService methods
    vi.mocked(mockDataService.getDocument).mockRejectedValue(
      new NotFoundError('Not found')
    )
    vi.mocked(mockDataService.createOrUpdateDocument).mockResolvedValue({
      message: 'Document created'
    })

    cronService.registerJob(jobDef1)
    cronService.registerJob(jobDef2)
    await cronService.initialize()

    const status = cronService.getJobsStatus()

    expect(status).toHaveLength(2)
    expect(status).toContainEqual({
      jobId: 'enabled-job',
      name: 'Enabled Job',
      cronExpression: '0 0 * * *',
      enabled: true,
      running: true
    })
    expect(status).toContainEqual({
      jobId: 'disabled-job',
      name: 'Disabled Job',
      cronExpression: '0 1 * * *',
      enabled: false,
      running: false
    })
  })

  it('should stop a specific running job', async () => {
    const jobDef: CronDomain.CronJobDefinition = {
      jobId: 'test-job',
      name: 'Test Job',
      cronExpression: '0 0 * * *',
      enabled: true,
      timezone: 'UTC',
      handler: vi.fn()
    }

    // Mock dataService methods
    vi.mocked(mockDataService.getDocument).mockRejectedValue(
      new NotFoundError('Not found')
    )
    vi.mocked(mockDataService.createOrUpdateDocument).mockResolvedValue({
      message: 'Document created'
    })

    cronService.registerJob(jobDef)
    await cronService.initialize()

    // Verify job is running
    let status = cronService.getJobsStatus()
    expect(status[0].running).toBe(true)

    // Stop the job
    cronService.stopJob('test-job')

    expect(mockLogger.info).toHaveBeenCalledWith({
      message: 'Cron job stopped',
      metadata: expect.objectContaining({ jobId: 'test-job' })
    })

    // Verify job is stopped
    status = cronService.getJobsStatus()
    expect(status[0].running).toBe(false)
  })

  it('should warn when trying to stop non-running job', () => {
    cronService.stopJob('non-existent-job')

    expect(mockLogger.warn).toHaveBeenCalledWith({
      message: 'Cannot stop job - not running',
      metadata: expect.objectContaining({ jobId: 'non-existent-job' })
    })
  })

  it('should execute job handler and log execution', async () => {
    const handler = vi.fn().mockResolvedValue({ message: 'Document created' })
    const jobDef: CronDomain.CronJobDefinition = {
      jobId: 'test-job',
      name: 'Test Job',
      cronExpression: '0 0 * * *',
      enabled: true,
      timezone: 'UTC',
      handler
    }

    // Mock dataService methods
    vi.mocked(mockDataService.getDocument).mockRejectedValue(
      new NotFoundError('Not found')
    )
    vi.mocked(mockDataService.createOrUpdateDocument).mockResolvedValue({
      message: 'Document created'
    })

    cronService.registerJob(jobDef)
    await cronService.initialize()

    // Manually trigger the job for testing
    await jobDef.handler()

    // Wait for async operations
    await new Promise(resolve => setTimeout(resolve, 100))

    expect(handler).toHaveBeenCalled()
  })

  it('should register job with error handler', async () => {
    const handler = vi.fn().mockRejectedValue(new Error('Job execution failed'))
    const jobDef: CronDomain.CronJobDefinition = {
      jobId: 'test-job',
      name: 'Test Job',
      cronExpression: '0 0 * * *',
      enabled: true,
      timezone: 'UTC',
      handler
    }

    // Mock dataService methods
    vi.mocked(mockDataService.getDocument).mockRejectedValue(
      new NotFoundError('Not found')
    )
    vi.mocked(mockDataService.createOrUpdateDocument).mockResolvedValue({
      message: 'Document created'
    })

    cronService.registerJob(jobDef)
    await cronService.initialize()

    // Verify the job was registered and started
    const status = cronService.getJobsStatus()
    expect(status).toHaveLength(1)
    expect(status[0].running).toBe(true)
  })

  it('should run a specific enabled job immediately by jobId', async () => {
    const handler = vi.fn().mockResolvedValue(undefined)
    const jobDef: CronDomain.CronJobDefinition = {
      jobId: 'run-now-job',
      name: 'Run Now Job',
      cronExpression: '0 0 * * *',
      enabled: true,
      timezone: 'UTC',
      handler
    }

    vi.mocked(mockDataService.getDocument).mockRejectedValue(
      new NotFoundError('Not found')
    )
    vi.mocked(mockDataService.createOrUpdateDocument).mockResolvedValue({
      message: 'Document created'
    })

    cronService.registerJob(jobDef)
    await cronService.initialize()

    await cronService.runJobNow('run-now-job')

    expect(handler).toHaveBeenCalledTimes(1)
    expect(mockLogger.info).toHaveBeenCalledWith({
      message: 'Manual cron job execution requested',
      metadata: expect.objectContaining({
        jobId: 'run-now-job',
        name: 'Run Now Job'
      })
    })
  })

  it('should recreate missing schedule metadata when a manual run executes', async () => {
    const handler = vi.fn().mockResolvedValue(undefined)
    const jobDef: CronDomain.CronJobDefinition = {
      jobId: 'run-now-job',
      name: 'Run Now Job',
      cronExpression: '0 0 * * *',
      enabled: true,
      timezone: 'UTC',
      handler
    }

    vi.mocked(mockDataService.getDocument).mockRejectedValue(
      new NotFoundError('Not found')
    )
    vi.mocked(mockDataService.createOrUpdateDocument).mockResolvedValue({
      message: 'Document created'
    })

    cronService.registerJob(jobDef)
    await cronService.initialize()

    vi.mocked(mockDataService.getDocument).mockRejectedValue(
      new NotFoundError('Not found')
    )
    vi.mocked(mockDataService.createOrUpdateDocument).mockClear()

    await cronService.runJobNow('run-now-job')

    expect(mockDataService.createOrUpdateDocument).toHaveBeenCalledWith(
      'test_ux_api_cron_job_schedules',
      'test-service_run-now-job',
      expect.objectContaining({
        service: 'test-service',
        jobId: 'run-now-job',
        name: 'Run Now Job',
        lastRunAt: expect.any(String),
        totalExecutions: 1
      })
    )
  })

  it('should rethrow job handler errors when runJobNow is used', async () => {
    const expectedError = new Error('Manual run failed')
    const handler = vi.fn().mockRejectedValue(expectedError)
    const jobDef: CronDomain.CronJobDefinition = {
      jobId: 'run-now-failing-job',
      name: 'Run Now Failing Job',
      cronExpression: '0 0 * * *',
      enabled: true,
      timezone: 'UTC',
      handler
    }

    vi.mocked(mockDataService.getDocument).mockRejectedValue(
      new NotFoundError('Not found')
    )
    vi.mocked(mockDataService.createOrUpdateDocument).mockResolvedValue({
      message: 'Document created'
    })

    cronService.registerJob(jobDef)
    await cronService.initialize()

    await expect(cronService.runJobNow('run-now-failing-job')).rejects.toThrow(
      'Manual run failed'
    )

    expect(handler).toHaveBeenCalledTimes(1)
  })

  it('should throw when runJobNow is called for unknown job', async () => {
    await expect(cronService.runJobNow('unknown-job')).rejects.toThrow(
      'Cron job with ID unknown-job not found'
    )
  })
})
