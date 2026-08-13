import { createCleanupOrphanOrganizationReferencesHandler } from '@/src/config/cronJobs/cleanupOrphanOrganizationReferencesHandler'
import { TestUtils } from '@/src/lib/tests/TestUtils'
import type { OrganizationService } from '@/src/services/OrganizationService'

describe('createCleanupOrphanOrganizationsHandler', () => {
  const testEnvironment = TestUtils.createTestEnvironment()

  beforeEach(() => {
    testEnvironment.mockClear()
  })

  it('runs cleanup and logs start/completion', async () => {
    const cleanupResult = {
      contracts: {
        scanned_docs: 10,
        updated_docs: 2,
        failed_docs: 1,
        removed_reference_ids: 3
      },
      emailDigestSchedulers: {
        scanned_docs: 5,
        updated_docs: 1,
        failed_docs: 0,
        removed_reference_ids: 2
      },
      emailDigestSchedulersLegacyFix: {
        updated: 0
      },
      claimCleanup: {
        organizationsRequested: 2
      }
    } satisfies Awaited<
      ReturnType<OrganizationService['cleanupOrphanOrganizationReferences']>
    >

    testEnvironment.spies.organizationService
      .spyFor('cleanupOrphanOrganizationReferences')
      .mockResolvedValue(cleanupResult)

    const handler =
      createCleanupOrphanOrganizationReferencesHandler(testEnvironment)
    await handler()

    expect(
      testEnvironment.spies.organizationService.spyFor(
        'cleanupOrphanOrganizationReferences'
      )
    ).toHaveBeenCalledWith([], {
      requestId: 'cron-cleanup-orphan-organizations',
      userId: 'system'
    })

    expect(testEnvironment.spies.logger.spyFor('info')).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Cleanup orphan organizations job started',
        metadata: { jobId: 'cleanup-orphan-organizations' }
      })
    )

    expect(testEnvironment.spies.logger.spyFor('info')).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Cleanup orphan organizations job completed',
        metadata: expect.objectContaining({
          jobId: 'cleanup-orphan-organizations',
          contracts: cleanupResult.contracts,
          emailDigestSchedulers: cleanupResult.emailDigestSchedulers,
          claimCleanup: cleanupResult.claimCleanup
        })
      })
    )
  })

  it('logs and rethrows when cleanup fails', async () => {
    const error = new Error('cleanup failed')

    testEnvironment.spies.organizationService
      .spyFor('cleanupOrphanOrganizationReferences')
      .mockRejectedValue(error)

    const handler =
      createCleanupOrphanOrganizationReferencesHandler(testEnvironment)

    await expect(handler()).rejects.toThrow('cleanup failed')

    expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Cleanup orphan organizations job failed',
        metadata: expect.objectContaining({
          jobId: 'cleanup-orphan-organizations',
          error: expect.any(String)
        })
      })
    )
  })
})
