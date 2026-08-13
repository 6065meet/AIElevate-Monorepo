import { TestUtils } from '@/src/lib/tests/TestUtils'

function createDeferredPromise(): {
  promise: Promise<void>
  resolve: () => void
} {
  let resolvePromise = () => {}

  const promise = new Promise<void>(resolve => {
    resolvePromise = resolve
  })

  return {
    promise,
    resolve: resolvePromise
  }
}

describe('OrganizationService', () => {
  const testEnvironment = TestUtils.createTestEnvironment()
  const service = testEnvironment.organizationService

  beforeEach(() => {
    testEnvironment.mockClear()
    vi.clearAllMocks()
  })

  describe('cleanupClaimsArtifactsForDeletedOrganizations', () => {
    it('triggers claim artifact cleanup once per deleted referenced organization', async () => {
      testEnvironment.spies.dataService
        .spyFor('deleteOrganizationClaimArtifacts')
        .mockResolvedValue(undefined)

      const result =
        await service.cleanupClaimsArtifactsForDeletedOrganizations(
          ['org_1', 'org_2', 'org_3', 'org_2'],
          {
            requestId: 'req-1',
            userId: 'system'
          }
        )

      expect(result).toEqual({ organizationsRequested: 3 })
      expect(
        testEnvironment.spies.dataService.spyFor(
          'deleteOrganizationClaimArtifacts'
        )
      ).toHaveBeenNthCalledWith(1, 'org_1', 'req-1', 'system')
      expect(
        testEnvironment.spies.dataService.spyFor(
          'deleteOrganizationClaimArtifacts'
        )
      ).toHaveBeenNthCalledWith(2, 'org_2', 'req-1', 'system')
      expect(
        testEnvironment.spies.dataService.spyFor(
          'deleteOrganizationClaimArtifacts'
        )
      ).toHaveBeenNthCalledWith(3, 'org_3', 'req-1', 'system')
    })

    it('returns zero when there are no deleted referenced organizations', async () => {
      const result =
        await service.cleanupClaimsArtifactsForDeletedOrganizations([], {
          requestId: 'req-2',
          userId: 'system'
        })

      expect(result).toEqual({ organizationsRequested: 0 })
      expect(
        testEnvironment.spies.dataService.spyFor(
          'deleteOrganizationClaimArtifacts'
        )
      ).not.toHaveBeenCalled()
    })

    it('includes failed organization ids in the thrown error message', async () => {
      testEnvironment.spies.dataService
        .spyFor('deleteOrganizationClaimArtifacts')
        .mockResolvedValueOnce(undefined)
        .mockRejectedValueOnce(new Error('claim service unavailable'))
        .mockRejectedValueOnce(new Error('gateway timeout'))

      await expect(
        service.cleanupClaimsArtifactsForDeletedOrganizations(
          ['org_1', 'org_2', 'org_3'],
          {
            requestId: 'req-5',
            userId: 'system'
          }
        )
      ).rejects.toThrow(
        'Failed to trigger claim artifact cleanup for one or more organizations: org_2: claim service unavailable; org_3: gateway timeout'
      )
    })

    it('limits claim artifact cleanup concurrency by batching requests', async () => {
      const deferredPromises = Array.from({ length: 11 }, () =>
        createDeferredPromise()
      )
      const secondBatchStarted = createDeferredPromise()

      let activeCalls = 0
      let peakConcurrency = 0
      let callIndex = 0

      testEnvironment.spies.organizationService
        .spyFor('cleanupClaimsArtifactsForOrganization')
        .mockImplementation(async () => {
          const deferredPromise = deferredPromises[callIndex]
          callIndex += 1

          if (callIndex === 11) {
            secondBatchStarted.resolve()
          }

          activeCalls += 1
          peakConcurrency = Math.max(peakConcurrency, activeCalls)

          await deferredPromise.promise

          activeCalls -= 1
        })

      const cleanupPromise =
        service.cleanupClaimsArtifactsForDeletedOrganizations(
          Array.from({ length: 11 }, (_, index) => `org_${index + 1}`),
          {
            requestId: 'req-4',
            userId: 'system'
          }
        )

      await Promise.resolve()
      await Promise.resolve()

      expect(peakConcurrency).toBe(10)
      expect(callIndex).toBe(10)

      for (const deferredPromise of deferredPromises.slice(0, 10)) {
        deferredPromise.resolve()
      }

      await secondBatchStarted.promise

      expect(callIndex).toBe(11)

      deferredPromises[10].resolve()

      await expect(cleanupPromise).resolves.toEqual({
        organizationsRequested: 11
      })
    })
  })

  describe('cleanupOrphanOrganizationReferences', () => {
    it('reuses removed org ids from domain cleanups for claim cleanup', async () => {
      testEnvironment.spies.organizationService
        .spyFor('cleanupOrphanOrganizationReferencesInContracts')
        .mockImplementation(async (_userContext, deletedOrganizationIds) => {
          deletedOrganizationIds?.add('org_1')
          deletedOrganizationIds?.add('org_2')

          return {
            scanned_docs: 1,
            updated_docs: 1,
            failed_docs: 0,
            removed_reference_ids: 2
          }
        })

      testEnvironment.spies.organizationService
        .spyFor('cleanupOrphanOrganizationReferencesInEmailDigestSchedulers')
        .mockImplementation(async (_userContext, deletedOrganizationIds) => {
          deletedOrganizationIds?.add('org_2')
          deletedOrganizationIds?.add('org_3')

          return {
            scanned_docs: 1,
            updated_docs: 1,
            failed_docs: 0,
            removed_reference_ids: 2
          }
        })

      testEnvironment.spies.organizationService
        .spyFor('fixLegacyEmptyOrgIdSchedulers')
        .mockResolvedValue({ updated: 0 })

      testEnvironment.spies.dataService
        .spyFor('deleteOrganizationClaimArtifacts')
        .mockResolvedValue(undefined)

      const result = await service.cleanupOrphanOrganizationReferences([], {
        requestId: 'req-3',
        userId: 'system'
      })

      expect(result.claimCleanup).toEqual({ organizationsRequested: 3 })
      expect(
        testEnvironment.spies.dataService.spyFor(
          'deleteOrganizationClaimArtifacts'
        )
      ).toHaveBeenCalledTimes(3)
      expect(
        testEnvironment.spies.dataService.spyFor(
          'deleteOrganizationClaimArtifacts'
        )
      ).toHaveBeenNthCalledWith(1, 'org_1', 'req-3', 'system')
      expect(
        testEnvironment.spies.dataService.spyFor(
          'deleteOrganizationClaimArtifacts'
        )
      ).toHaveBeenNthCalledWith(2, 'org_2', 'req-3', 'system')
      expect(
        testEnvironment.spies.dataService.spyFor(
          'deleteOrganizationClaimArtifacts'
        )
      ).toHaveBeenNthCalledWith(3, 'org_3', 'req-3', 'system')
    })

    it('includes provided deleted org ids in claim cleanup', async () => {
      testEnvironment.spies.organizationService
        .spyFor('cleanupOrphanOrganizationReferencesInContracts')
        .mockImplementation(async (_userContext, deletedOrganizationIds) => {
          deletedOrganizationIds?.add('org_3')

          return {
            scanned_docs: 1,
            updated_docs: 1,
            failed_docs: 0,
            removed_reference_ids: 1
          }
        })

      testEnvironment.spies.organizationService
        .spyFor('cleanupOrphanOrganizationReferencesInEmailDigestSchedulers')
        .mockImplementation(async (_userContext, deletedOrganizationIds) => {
          deletedOrganizationIds?.add('org_2')

          return {
            scanned_docs: 1,
            updated_docs: 1,
            failed_docs: 0,
            removed_reference_ids: 1
          }
        })

      testEnvironment.spies.organizationService
        .spyFor('fixLegacyEmptyOrgIdSchedulers')
        .mockResolvedValue({ updated: 0 })

      testEnvironment.spies.dataService
        .spyFor('deleteOrganizationClaimArtifacts')
        .mockResolvedValue(undefined)

      const result = await service.cleanupOrphanOrganizationReferences(
        ['org_1', 'org_2'],
        {
          requestId: 'req-6',
          userId: 'system'
        }
      )

      expect(result.claimCleanup).toEqual({ organizationsRequested: 3 })
      expect(
        testEnvironment.spies.dataService.spyFor(
          'deleteOrganizationClaimArtifacts'
        )
      ).toHaveBeenCalledTimes(3)
      expect(
        testEnvironment.spies.dataService.spyFor(
          'deleteOrganizationClaimArtifacts'
        )
      ).toHaveBeenNthCalledWith(1, 'org_1', 'req-6', 'system')
      expect(
        testEnvironment.spies.dataService.spyFor(
          'deleteOrganizationClaimArtifacts'
        )
      ).toHaveBeenNthCalledWith(2, 'org_2', 'req-6', 'system')
      expect(
        testEnvironment.spies.dataService.spyFor(
          'deleteOrganizationClaimArtifacts'
        )
      ).toHaveBeenNthCalledWith(3, 'org_3', 'req-6', 'system')
    })
  })
})
