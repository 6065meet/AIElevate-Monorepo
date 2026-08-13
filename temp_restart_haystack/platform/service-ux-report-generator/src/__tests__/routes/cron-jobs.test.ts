import request from 'supertest'
import { InternalServerError } from '@/library-common-resources/errors/exceptions'
import { createTestApp } from '@/src/App/createTestApp'
import { createTestEnvironment } from '@/src/environment/createTestEnvironment'

describe('cron-jobs routes', () => {
  const testEnvironment = createTestEnvironment()
  const buildApp = () => createTestApp(testEnvironment).expressApp

  const cronJobStatus = {
    jobId: 'send-email-digest',
    name: 'Send Email Digest',
    enabled: true,
    running: true,
    cronExpression: '*/15 * * * *'
  } satisfies ReturnType<
    typeof testEnvironment.cronService.getJobsStatus
  >[number]

  beforeEach(() => {
    testEnvironment.mockClear()
  })

  describe('GET /cron-jobs', () => {
    it('success: returns all cron jobs with job ids', async () => {
      testEnvironment.spies.cronService
        .spyFor('getJobsStatus')
        .mockReturnValue([cronJobStatus])

      const app = buildApp()
      const res = await request(app).get('/cron-jobs')

      expect(res.status).toBe(200)
      expect(res.body).toEqual([cronJobStatus])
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

      const app = buildApp()
      const res = await request(app).get('/cron-jobs')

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

      const app = buildApp()
      const res = await request(app).post('/cron-jobs/send-email-digest/run')

      expect(res.status).toBe(200)
      expect(res.body).toMatchObject({
        message: 'Cron job send-email-digest executed successfully',
        jobId: 'send-email-digest',
        name: 'Send Email Digest'
      })
      expect(
        testEnvironment.spies.cronService.spyFor('runJobNow')
      ).toHaveBeenCalledWith('send-email-digest')
    })

    it('error: returns 404 when cron job id does not exist', async () => {
      testEnvironment.spies.cronService
        .spyFor('getJobsStatus')
        .mockReturnValue([])

      const app = buildApp()
      const res = await request(app).post('/cron-jobs/missing-job/run')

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
        .mockRejectedValue(new InternalServerError('Execution failed'))

      const app = buildApp()
      const res = await request(app).post('/cron-jobs/send-email-digest/run')

      expect(res.status).toBe(500)
      expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalled()
    })
  })
})
