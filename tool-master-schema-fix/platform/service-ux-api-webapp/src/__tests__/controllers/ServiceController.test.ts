import { NotFoundError } from '@/library-common-resources/errors/exceptions'
import { createFixture } from '@/library-common-resources/testing/utils'
import { RecoveryTimelineDomain } from '@/library-common-resources/validators/domains/RecoveryTimeline'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { TestUtils } from '@/src/lib/tests/TestUtils'

describe('ServiceController', () => {
  const testEnvironment = TestUtils.createTestEnvironment()
  const controller = testEnvironment.serviceController
  const userContext = {
    requestId: 'req-test',
    userId: 'user@test.com'
  } satisfies UserDomain.UserContext

  beforeEach(() => {
    testEnvironment.mockClear()
    vi.clearAllMocks()
  })

  // -------------------------------------------------------------------------

  describe('getRecoveryTimelineByService', () => {
    it('fetches the service, then its encounter services, then builds the timeline', async () => {
      const svc = createFixture(
        RecoveryTimelineDomain.validators.ClaimServiceHitSchema
      )
      svc.id = 'svc-1'
      svc.encounter_id = 'enc-1'

      const allServices = [
        svc,
        createFixture(RecoveryTimelineDomain.validators.ClaimServiceHitSchema, {
          seed: 2
        })
      ]
      const claimEsIdMap = new Map([['clm-1', 'es-clm-1']])
      const timeline = createFixture(
        RecoveryTimelineDomain.validators.RecoveryTimelineResponseSchema
      )

      testEnvironment.spies.recoveryTimelineService
        .spyFor('getService')
        .mockResolvedValue(svc)
      testEnvironment.spies.recoveryTimelineService
        .spyFor('getServicesForEncounter')
        .mockResolvedValue(allServices)
      testEnvironment.spies.recoveryTimelineService
        .spyFor('resolveClaimEsIdMap')
        .mockResolvedValue(claimEsIdMap)
      testEnvironment.spies.recoveryTimelineService
        .spyFor('buildTimeline')
        .mockReturnValue(timeline)

      const result = await controller.getRecoveryTimelineByService(
        'svc-1',
        userContext
      )

      expect(result).toBe(timeline)
      expect(
        testEnvironment.spies.recoveryTimelineService.spyFor('getService')
      ).toHaveBeenCalledWith('svc-1', userContext, undefined, undefined)
      expect(
        testEnvironment.spies.recoveryTimelineService.spyFor(
          'getServicesForEncounter'
        )
      ).toHaveBeenCalledWith('enc-1', userContext, undefined, undefined)
      expect(
        testEnvironment.spies.recoveryTimelineService.spyFor(
          'resolveClaimEsIdMap'
        )
      ).toHaveBeenCalledWith(allServices, userContext, undefined, undefined)
      expect(
        testEnvironment.spies.recoveryTimelineService.spyFor('buildTimeline')
      ).toHaveBeenCalledWith(allServices, claimEsIdMap, 'svc-1')
    })

    it('propagates NotFoundError when the service does not exist', async () => {
      testEnvironment.spies.recoveryTimelineService
        .spyFor('getService')
        .mockRejectedValue(
          new NotFoundError('Service not found for serviceId=missing')
        )

      await expect(
        controller.getRecoveryTimelineByService('missing', userContext)
      ).rejects.toThrow(NotFoundError)
    })
  })
})
