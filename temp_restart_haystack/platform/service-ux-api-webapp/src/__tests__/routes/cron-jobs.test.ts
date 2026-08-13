import request from 'supertest'
import { InternalServerError } from '@/library-common-resources/errors/exceptions'
import { TestUtils } from '@/src/lib/tests/TestUtils'

describe('cron-jobs routes', () => {
  const testEnvironment = TestUtils.createTestEnvironment()
  const cronJobStatus = {
    jobId: 'expire-contracts',
    name: 'Expire Contracts',
    enabled: true,
    running: true,
    cronExpression: '0 0 * * *'
  } satisfies ReturnType<
    typeof testEnvironment.cronService.getJobsStatus
  >[number]

  beforeEach(() => {
    testEnvironment.logger.level = 'silent'
    testEnvironment.mockClear()
  })

  describe('GET /cron-jobs', () => {
    it('success: returns all cron jobs with job ids', async () => {
      const secondCronJobStatus = {
        jobId: 'cleanup-stalled-contracts',
        name: 'Cleanup Stalled Contracts',
        enabled: true,
        running: true,
        cronExpression: '0 * * * *'
      } satisfies ReturnType<
        typeof testEnvironment.cronService.getJobsStatus
      >[number]

      testEnvironment.spies.cronService
        .spyFor('getJobsStatus')
        .mockReturnValue([cronJobStatus, secondCronJobStatus])

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .get('/cron-jobs')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')

      expect(res.status).toBe(200)
      expect(res.body).toEqual([cronJobStatus, secondCronJobStatus])
      expect(
        testEnvironment.spies.cronService.spyFor('getJobsStatus')
      ).toHaveBeenCalledTimes(1)
    })

    it('error: returns 500 when getting cron jobs fails', async () => {
      testEnvironment.spies.cronService
        .spyFor('getJobsStatus')
        .mockImplementation(() => {
          throw new InternalServerError('Failed to fetch cron jobs')
        })

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .get('/cron-jobs')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')

      expect(res.status).toBe(500)
      expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalled()
    })
  })

  describe('POST /cron-jobs/:jobId/run', () => {
    it('success: runs cron job immediately by jobId', async () => {
      testEnvironment.spies.cronService
        .spyFor('getJobsStatus')
        .mockReturnValue([cronJobStatus])

      testEnvironment.spies.cronService
        .spyFor('runJobNow')
        .mockResolvedValue(undefined)

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .post('/cron-jobs/expire-contracts/run')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')

      expect(res.status).toBe(200)
      expect(res.body).toMatchObject({
        message: 'Cron job expire-contracts executed successfully',
        jobId: 'expire-contracts',
        name: 'Expire Contracts'
      })
      expect(typeof res.body.triggeredAt).toBe('string')

      expect(
        testEnvironment.spies.cronService.spyFor('getJobsStatus')
      ).toHaveBeenCalledTimes(1)
      expect(
        testEnvironment.spies.cronService.spyFor('runJobNow')
      ).toHaveBeenCalledWith('expire-contracts')
    })

    it('error: returns 404 when cron job id does not exist', async () => {
      testEnvironment.spies.cronService
        .spyFor('getJobsStatus')
        .mockReturnValue([])

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .post('/cron-jobs/missing-job/run')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')

      expect(res.status).toBe(404)
      expect(
        testEnvironment.spies.cronService.spyFor('runJobNow')
      ).not.toHaveBeenCalled()
    })

    it('error: returns 500 when runJobNow throws unexpectedly', async () => {
      testEnvironment.spies.cronService
        .spyFor('getJobsStatus')
        .mockReturnValue([cronJobStatus])

      testEnvironment.spies.cronService
        .spyFor('runJobNow')
        .mockRejectedValue(
          new InternalServerError('Unexpected cron service error')
        )

      const app = TestUtils.createTestApp(testEnvironment).expressApp
      const res = await request(app)
        .post('/cron-jobs/expire-contracts/run')
        .set('x-request-id', 'test-req-id')
        .set('x-user-id', 'test@example.com')

      expect(res.status).toBe(500)
      expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalled()
    })
  })
})
