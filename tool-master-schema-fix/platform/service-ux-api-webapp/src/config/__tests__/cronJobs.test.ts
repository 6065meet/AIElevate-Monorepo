import { CronJobRegistry, registerAllCronJobs } from '@/src/config/cronJobs'
import { TestUtils } from '@/src/lib/tests/TestUtils'

describe('CronJobRegistry', () => {
  const testEnvironment = TestUtils.createTestEnvironment()

  beforeEach(() => {
    testEnvironment.mockClear()
  })

  it('builds the hourly contract display-name backfill job definition', async () => {
    const registry = new CronJobRegistry(testEnvironment)

    const job = registry.backfillContractDisplayNames()

    expect(job).toMatchObject({
      jobId: 'backfill-contract-display-names',
      name: 'Backfill Contract Display Names',
      cronExpression: '0 * * * *',
      enabled: true,
      timezone: 'UTC',
      description:
        'Persists missing payer_name, organization_names, and contract_name fields for TruePay contracts and standard charges'
    })

    testEnvironment.spies.contractService
      .spyFor('backfillMissingDisplayNames')
      .mockResolvedValue({
        contracts: { scanned: 0, updated: 0 },
        standardCharges: { scanned: 0, updated: 0 }
      })

    await expect(job.handler()).resolves.toBeUndefined()
    expect(
      testEnvironment.spies.contractService.spyFor(
        'backfillMissingDisplayNames'
      )
    ).toHaveBeenCalledWith({
      requestId: 'cron-backfill-contract-display-names',
      userId: 'system'
    })
  })

  it('registers all cron jobs including the backfill job', () => {
    registerAllCronJobs(testEnvironment)

    const registerJobSpy =
      testEnvironment.spies.cronService.spyFor('registerJob')
    const registeredJobIds = registerJobSpy.mock.calls.map(
      ([jobDefinition]) => jobDefinition.jobId
    )

    expect(registeredJobIds).toEqual([
      'expire-contracts',
      'cleanup-stalled-contracts',
      'backfill-contract-display-names',
      'cleanup-orphan-organizations',
      'cleanup-orphan-claim-services',
      'cleanup-orphan-contract-resources',
      'cleanup-orphan-connections',
      'check-organization-connections'
    ])
  })
})
