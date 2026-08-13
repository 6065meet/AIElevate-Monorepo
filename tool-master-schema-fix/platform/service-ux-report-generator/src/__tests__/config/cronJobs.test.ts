import { CronJobRegistry } from '@/src/config/cronJobs'
import { createTestEnvironment } from '@/src/environment/createTestEnvironment'

describe('CronJobRegistry', () => {
  it('registers send and preview cleanup jobs with expected schedules', () => {
    const environment = createTestEnvironment()
    const registry = new CronJobRegistry(environment)

    const jobs = registry.getAllJobs()

    expect(jobs.map(job => job.jobId)).toEqual([
      'send-email-digest',
      'cleanup-email-digest-preview'
    ])

    const cleanupJob = jobs.find(
      job => job.jobId === 'cleanup-email-digest-preview'
    )

    expect(cleanupJob).toBeDefined()
    expect(cleanupJob?.cronExpression).toBe('0 1 * * 6')
    expect(cleanupJob?.timezone).toBe('UTC')
  })
})
