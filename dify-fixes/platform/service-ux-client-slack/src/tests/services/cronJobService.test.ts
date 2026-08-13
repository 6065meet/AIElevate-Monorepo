import type { CronJob } from 'cron'
import { CronJobService } from '../../services/cronJobService'

describe('CronJobService', () => {
  let cronJob: CronJob

  beforeEach(() => {
    jest.clearAllMocks()
  })

  afterEach(() => {
    if (cronJob) {
      cronJob.stop()
    }
  })

  it('should create a new cron job with createNewCronJob and grab the same one with getCronJob', async () => {
    const cronJobService = new CronJobService()

    const cronFunc = jest.fn()
    const key = 'testJob'
    const time = '0 0 * * *'
    const timeZone = 'America/New_York'
    cronJob = cronJobService.createNewCronJob(key, time, cronFunc, timeZone)
    await cronJob.fireOnTick()

    expect(cronJob).toBeDefined()
    expect(cronJob.cronTime.source).toBe(time)
    expect(cronJob.cronTime.timeZone).toBe(timeZone)
    expect(cronFunc).toHaveBeenCalled()

    const retrievedCronJob = cronJobService.getCronJob(key)
    expect(retrievedCronJob).toBeDefined()
    expect(retrievedCronJob.cronTime.source).toBe(time)
    expect(retrievedCronJob.cronTime.timeZone).toBe(timeZone)
  })

  it('should stop and replace an existing cron job if the key is the same with createNewCronJob', () => {
    const cronJobService = new CronJobService()

    const cronFunc1 = jest.fn()
    const cronFunc2 = jest.fn()
    const key = 'testJob'
    const time1 = '0 0 * * *'
    const time2 = '0 1 * * *'
    const timeZone = 'America/New_York'

    const existingCronJob = cronJobService.createNewCronJob(
      key,
      time1,
      cronFunc1,
      timeZone
    )
    expect(existingCronJob).toBeDefined()
    expect(existingCronJob.cronTime.source).toBe(time1)
    expect(existingCronJob.cronTime.timeZone).toBe(timeZone)

    const newCronJob = cronJobService.createNewCronJob(
      key,
      time2,
      cronFunc2,
      timeZone
    )
    expect(newCronJob).toBeDefined()
    expect(newCronJob.cronTime.source).toBe(time2)
    expect(newCronJob.cronTime.timeZone).toBe(timeZone)
    newCronJob.stop()
  })
})
