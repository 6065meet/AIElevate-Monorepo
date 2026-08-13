import { CronJob } from 'cron'

export class CronJobService {
  private cronDB: Record<string, CronJob> = {}

  /**
   * Creates a new cron job. Stops and replace the previous cron job if the key is the same
   * @param key unique key for this job
   * @param time cron syntax string for the job
   * @param cronFunc function to call
   * @param timeZone timezone for the time, defaults to 'America/New_York' if left empty
   */
  createNewCronJob = (
    key: string,
    time: string,
    // biome-ignore lint/complexity/noBannedTypes: <explanation>
    cronFunc: Function,
    timeZone = 'America/New_York'
  ): CronJob => {
    const job = new CronJob(
      time, // cronTime
      () => {
        cronFunc()
      },
      null, // onComplete
      true, // start
      timeZone // timeZone
    )
    const cronJob = this.cronDB[key]
    if (cronJob) {
      cronJob.stop()
    }
    this.cronDB[key] = job
    return job
  }

  getCronJob = (key: string): CronJob => {
    return this.cronDB[key]
  }
}

export default new CronJobService()
