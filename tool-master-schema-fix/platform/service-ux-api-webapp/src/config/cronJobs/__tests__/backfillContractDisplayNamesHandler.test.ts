import { createBackfillContractDisplayNamesHandler } from '@/src/config/cronJobs/backfillContractDisplayNamesHandler'
import { TestUtils } from '@/src/lib/tests/TestUtils'
import type { ContractService } from '@/src/services/ContractService'

describe('createBackfillContractDisplayNamesHandler', () => {
  const testEnvironment = TestUtils.createTestEnvironment()

  beforeEach(() => {
    testEnvironment.mockClear()
  })

  it('runs the backfill and logs start/completion', async () => {
    const backfillResult = {
      contracts: {
        scanned: 3,
        updated: 2
      },
      standardCharges: {
        scanned: 5,
        updated: 4
      }
    } satisfies Awaited<
      ReturnType<ContractService['backfillMissingDisplayNames']>
    >

    testEnvironment.spies.contractService
      .spyFor('backfillMissingDisplayNames')
      .mockResolvedValue(backfillResult)

    const handler = createBackfillContractDisplayNamesHandler(testEnvironment)
    await handler()

    expect(
      testEnvironment.spies.contractService.spyFor(
        'backfillMissingDisplayNames'
      )
    ).toHaveBeenCalledWith({
      requestId: 'cron-backfill-contract-display-names',
      userId: 'system'
    })

    expect(testEnvironment.spies.logger.spyFor('info')).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Backfill contract display names job started',
        metadata: { jobId: 'backfill-contract-display-names' }
      })
    )

    expect(testEnvironment.spies.logger.spyFor('info')).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Backfill contract display names job completed',
        metadata: expect.objectContaining({
          jobId: 'backfill-contract-display-names',
          contracts: backfillResult.contracts,
          standardCharges: backfillResult.standardCharges
        })
      })
    )
  })

  it('logs and rethrows when the backfill fails', async () => {
    const error = new Error('backfill failed')

    testEnvironment.spies.contractService
      .spyFor('backfillMissingDisplayNames')
      .mockRejectedValue(error)

    const handler = createBackfillContractDisplayNamesHandler(testEnvironment)

    await expect(handler()).rejects.toThrow('backfill failed')

    expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Backfill contract display names job failed',
        metadata: expect.objectContaining({
          jobId: 'backfill-contract-display-names',
          error: expect.any(String)
        })
      })
    )
  })
})
