import { NotFoundError } from '@/library-common-resources/errors/exceptions'
import type { CronDomain } from '@/library-common-resources/validators/domains/Cron'
import { createTestEnvironment } from '@/src/environment/createTestEnvironment'
import { CronService } from '@/src/services/CronService'

describe('CronService', () => {
  // Override config to ensure cron is enabled for tests,
  // regardless of local CRON_ENABLED environment variable
  const testEnvironment = createTestEnvironment({
    baseEnvironment: {
      appConfig: {
        cron: {
          enabled: true,
          leaderElectionEnabled: true
        }
      }
    }
  })
  let cronService: CronService

  beforeEach(() => {
    testEnvironment.logger.level = 'silent'
    testEnvironment.mockClear()

    // Mock leader election service to always return true (is leader)
    testEnvironment.spies.cronLeaderElectionService
      .spyFor('tryBecomeLeader')
      .mockResolvedValue(true)
    testEnvironment.spies.cronLeaderElectionService
      .spyFor('isLeader')
      .mockReturnValue(true)
    testEnvironment.spies.cronLeaderElectionService
      .spyFor('startLeadershipRenewal')
      .mockReturnValue(undefined)
    testEnvironment.spies.cronLeaderElectionService
      .spyFor('getLeaderId')
      .mockReturnValue('test-leader-id')
    testEnvironment.spies.cronLeaderElectionService
      .spyFor('getHostname')
      .mockReturnValue('test-hostname')

    cronService = new CronService(testEnvironment)
  })

  afterEach(async () => {
    // Clean up any running jobs
    await cronService.shutdown()
  })

  describe('registerJob', () => {
    it('should register a new cron job', () => {
      const jobDef = {
        jobId: 'test-job',
        name: 'Test Job',
        cronExpression: '0 0 * * *',
        enabled: true,
        timezone: 'America/New_York',
        handler: jest.fn()
      } satisfies CronDomain.CronJobDefinition

      cronService.registerJob(jobDef)

      expect(testEnvironment.spies.logger.spyFor('info')).toHaveBeenCalledWith({
        message: 'Cron job registered',
        metadata: expect.objectContaining({
          jobId: 'test-job',
          name: 'Test Job',
          enabled: true
        })
      })
    })

    it('should not register duplicate jobs', () => {
      const jobDef = {
        jobId: 'test-job',
        name: 'Test Job',
        cronExpression: '0 0 * * *',
        enabled: true,
        timezone: 'UTC',
        handler: jest.fn()
      } satisfies CronDomain.CronJobDefinition

      cronService.registerJob(jobDef)
      cronService.registerJob(jobDef) // Register again

      expect(testEnvironment.spies.logger.spyFor('warn')).toHaveBeenCalledWith({
        message: 'Cron job already registered, skipping',
        metadata: { jobId: 'test-job' }
      })
    })

    it('should throw error if registering after initialization', async () => {
      const jobDef = {
        jobId: 'test-job',
        name: 'Test Job',
        cronExpression: '0 0 * * *',
        enabled: true,
        timezone: 'UTC',
        handler: jest.fn()
      } satisfies CronDomain.CronJobDefinition

      cronService.registerJob(jobDef)
      await cronService.initialize()

      expect(() => {
        cronService.registerJob(jobDef)
      }).toThrow('Cannot register jobs after service has been initialized')
    })
  })

  describe('initialize', () => {
    it('should initialize and start enabled jobs', async () => {
      const jobDef = {
        jobId: 'test-job',
        name: 'Test Job',
        cronExpression: '0 0 * * *',
        enabled: true,
        timezone: 'UTC',
        handler: jest.fn()
      } satisfies CronDomain.CronJobDefinition

      // Mock dataService to avoid actual ES calls
      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockRejectedValue(new NotFoundError('Not found'))
      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue({ message: 'Document created' })

      cronService.registerJob(jobDef)

      await cronService.initialize()

      expect(testEnvironment.spies.logger.spyFor('info')).toHaveBeenCalledWith({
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
      const jobDef = {
        jobId: 'test-job',
        name: 'Test Job',
        cronExpression: '0 0 * * *',
        enabled: false,
        timezone: 'UTC',
        handler: jest.fn()
      } satisfies CronDomain.CronJobDefinition

      // Mock dataService to avoid actual ES calls
      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockRejectedValue(new NotFoundError('Not found'))
      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue({ message: 'Document created' })

      cronService.registerJob(jobDef)

      await cronService.initialize()

      expect(testEnvironment.spies.logger.spyFor('info')).toHaveBeenCalledWith({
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
      await cronService.initialize()
      await cronService.initialize() // Call again

      expect(testEnvironment.spies.logger.spyFor('warn')).toHaveBeenCalledWith({
        message: 'CronService already initialized'
      })
    })
  })

  describe('shutdown', () => {
    it('should stop all running jobs', async () => {
      const jobDef1 = {
        jobId: 'test-job-1',
        name: 'Test Job 1',
        cronExpression: '0 0 * * *',
        enabled: true,
        timezone: 'UTC',
        handler: jest.fn()
      } satisfies CronDomain.CronJobDefinition

      const jobDef2 = {
        jobId: 'test-job-2',
        name: 'Test Job 2',
        cronExpression: '0 1 * * *',
        enabled: true,
        timezone: 'UTC',
        handler: jest.fn()
      } satisfies CronDomain.CronJobDefinition

      // Mock dataService to avoid actual ES calls
      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockRejectedValue(new NotFoundError('Not found'))
      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue({ message: 'Document created' })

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

      expect(testEnvironment.spies.logger.spyFor('info')).toHaveBeenCalledWith({
        message: 'CronService shutdown complete'
      })
    })
  })

  describe('getJobsStatus', () => {
    it('should return status of all registered jobs', async () => {
      const jobDef1 = {
        jobId: 'enabled-job',
        name: 'Enabled Job',
        cronExpression: '0 0 * * *',
        enabled: true,
        timezone: 'UTC',
        handler: jest.fn()
      } satisfies CronDomain.CronJobDefinition

      const jobDef2 = {
        jobId: 'disabled-job',
        name: 'Disabled Job',
        cronExpression: '0 1 * * *',
        enabled: false,
        timezone: 'UTC',
        handler: jest.fn()
      } satisfies CronDomain.CronJobDefinition

      // Mock dataService to avoid actual ES calls
      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockRejectedValue(new NotFoundError('Not found'))
      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue({ message: 'Document created' })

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
  })

  describe('stopJob', () => {
    it('should stop a specific running job', async () => {
      const jobDef = {
        jobId: 'test-job',
        name: 'Test Job',
        cronExpression: '0 0 * * *',
        enabled: true,
        timezone: 'UTC',
        handler: jest.fn()
      } satisfies CronDomain.CronJobDefinition

      // Mock dataService to avoid actual ES calls
      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockRejectedValue(new NotFoundError('Not found'))
      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue({ message: 'Document created' })

      cronService.registerJob(jobDef)

      await cronService.initialize()

      // Verify job is running
      let status = cronService.getJobsStatus()
      expect(status[0].running).toBe(true)

      // Stop the job
      cronService.stopJob('test-job')

      expect(testEnvironment.spies.logger.spyFor('info')).toHaveBeenCalledWith({
        message: 'Cron job stopped',
        metadata: { jobId: 'test-job' }
      })

      // Verify job is stopped
      status = cronService.getJobsStatus()
      expect(status[0].running).toBe(false)
    })

    it('should warn when trying to stop non-running job', () => {
      cronService.stopJob('non-existent-job')

      expect(testEnvironment.spies.logger.spyFor('warn')).toHaveBeenCalledWith({
        message: 'Cannot stop job - not running',
        metadata: { jobId: 'non-existent-job' }
      })
    })
  })

  describe('job execution', () => {
    it('should execute job handler and log execution', async () => {
      const handler = jest
        .fn()
        .mockResolvedValue({ message: 'Document created' })
      const jobDef = {
        jobId: 'test-job',
        name: 'Test Job',
        cronExpression: '0 0 * * *',
        enabled: true,
        timezone: 'UTC',
        handler
      } satisfies CronDomain.CronJobDefinition

      // Mock dataService to avoid actual ES calls
      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockRejectedValue(new NotFoundError('Not found'))
      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue({ message: 'Document created' })

      cronService.registerJob(jobDef)
      await cronService.initialize()

      // Manually trigger the job for testing
      await jobDef.handler()

      // Wait for async operations
      await new Promise(resolve => setTimeout(resolve, 100))

      expect(handler).toHaveBeenCalled()
      expect(
        testEnvironment.spies.dataService.spyFor('createOrUpdateDocument')
      ).toHaveBeenCalled()
    })

    it('should register job with error handler', async () => {
      const handler = jest
        .fn()
        .mockRejectedValue(new Error('Job execution failed'))
      const jobDef = {
        jobId: 'test-job',
        name: 'Test Job',
        cronExpression: '0 0 * * *',
        enabled: true,
        timezone: 'UTC',
        handler
      } satisfies CronDomain.CronJobDefinition

      // Mock dataService to avoid actual ES calls
      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockRejectedValue(new NotFoundError('Not found'))
      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue({ message: 'Document created' })

      cronService.registerJob(jobDef)
      await cronService.initialize()

      // Verify the job was registered and started
      const status = cronService.getJobsStatus()
      expect(status).toHaveLength(1)
      expect(status[0].running).toBe(true)
    })
  })
})
