import { beforeEach, describe, expect, it } from 'vitest'
import type { FeatureFlagDomain } from '@/library-common-resources/validators/domains/FeatureFlag'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { USER_ROLES } from '@/src/constants/UserRoles'
import { createTestContext } from '@/src/test/createTestContext'

describe('RbacStore', () => {
  const testContext = createTestContext()

  const mockUser: UserDomain.UserAccount = {
    name: 'Test User',
    email: 'test@example.com',
    roles: [USER_ROLES.ADMIN],
    active: true
  }

  beforeEach(() => {
    testContext.restoreAll()
  })

  describe('isOnboardingV2Enabled', () => {
    it('returns true when version 2 is enabled', async () => {
      const environment = testContext.createEnvironment()

      environment.spies.featureFlagsRestService
        .spyFor('getFeatureFlags')
        .mockResolvedValue({
          'release-ux-ai-12884-onboarding-version': {
            defaultVersion: 2,
            versions: [{ enabled: true, value: 2 }]
          }
        })

      const { rbacStore } = testContext.createStores()

      await rbacStore.fetchFeatureFlags()

      expect(rbacStore.isOnboardingV2Enabled).toBe(true)
    })

    it('returns true when version 2 is enabled but defaultVersion is not 2', async () => {
      const environment = testContext.createEnvironment()

      environment.spies.featureFlagsRestService
        .spyFor('getFeatureFlags')
        .mockResolvedValue({
          'release-ux-ai-12884-onboarding-version': {
            defaultVersion: 1,
            versions: [
              { enabled: true, value: 1 },
              { enabled: true, value: 2 }
            ]
          }
        })

      const { rbacStore } = testContext.createStores()

      await rbacStore.fetchFeatureFlags()

      expect(rbacStore.isOnboardingV2Enabled).toBe(true)
    })

    it('returns false when version 2 is not enabled', async () => {
      const environment = testContext.createEnvironment()

      environment.spies.featureFlagsRestService
        .spyFor('getFeatureFlags')
        .mockResolvedValue({
          'release-ux-ai-12884-onboarding-version': {
            defaultVersion: 1,
            versions: [{ enabled: true, value: 1 }]
          }
        })

      const { rbacStore } = testContext.createStores()

      await rbacStore.fetchFeatureFlags()

      expect(rbacStore.isOnboardingV2Enabled).toBe(false)
    })
  })

  describe('userCan', () => {
    it('should respect feature flags', async () => {
      const environment = testContext.createEnvironment()

      environment.spies.featureFlagsRestService
        .spyFor('getFeatureFlags')
        .mockResolvedValue({
          'release-ux-ai-8166-enable-claimflow-version': {
            versions: [{ value: 1, enabled: true }],
            defaultVersion: 1
          }
        })

      const { rbacStore, userStore } = testContext.createStores()

      userStore.setUser(mockUser)
      await rbacStore.fetchFeatureFlags()

      expect(rbacStore.userCan('viewRoute:/claim-flow')).toBe(true)
    })
  })

  describe('userCanAccessRoute', () => {
    it('should allow access by default when no permission mapping exists', () => {
      const { rbacStore, userStore } = testContext.createStores()

      userStore.setUser(mockUser)

      expect(rbacStore.userCanAccessRoute('/login')).toBe(true)
    })

    it('should allow anonymous access to unmapped routes', () => {
      const { rbacStore } = testContext.createStores()

      expect(rbacStore.userCanAccessRoute('/login')).toBe(true)
    })

    it('should respect feature flags for mapped routes', async () => {
      const environment = testContext.createEnvironment()

      environment.spies.featureFlagsRestService
        .spyFor('getFeatureFlags')
        .mockResolvedValue({
          'release-ux-ai-8166-enable-claimflow-version': {
            versions: [{ value: 1, enabled: true }],
            defaultVersion: 1
          }
        })

      const { rbacStore, userStore } = testContext.createStores()

      userStore.setUser(mockUser)
      await rbacStore.fetchFeatureFlags()

      expect(rbacStore.userCanAccessRoute('/claim-flow')).toBe(true)
    })

    it('should deny access when feature flag is disabled', async () => {
      const environment = testContext.createEnvironment()

      environment.spies.featureFlagsRestService
        .spyFor('getFeatureFlags')
        .mockResolvedValue({
          'release-ux-ai-8166-enable-claimflow-version': {
            versions: [
              { value: 1, enabled: false },
              { value: 2, enabled: false }
            ],
            defaultVersion: 1
          }
        })

      const { rbacStore, userStore } = testContext.createStores()

      userStore.setUser(mockUser)
      await rbacStore.fetchFeatureFlags()

      expect(rbacStore.userCanAccessRoute('/claim-flow')).toBe(false)
    })

    it('should self-heal claim flow access once a delayed/missing bulk flag fetch resolves', async () => {
      const environment = testContext.createEnvironment()

      // Simulate the boot-time bulk fetch coming back without the claim flow
      // flag (e.g. a transient backend/cache miss), which previously left
      // Claim Flow permanently hidden from the side menu.
      environment.spies.featureFlagsRestService
        .spyFor('getFeatureFlags')
        .mockResolvedValue({})

      const getFeatureFlagValueSpy = environment.spies.featureFlagsRestService
        .spyFor('getFeatureFlagValue')
        .mockResolvedValue({
          featureFlagKey: 'release-ux-ai-8166-enable-claimflow-version',
          value: { versions: [{ value: 1, enabled: true }], defaultVersion: 1 }
        })

      const { rbacStore, userStore } = testContext.createStores()

      userStore.setUser(mockUser)
      await rbacStore.fetchFeatureFlags()

      expect(rbacStore.userCanAccessRoute('/claim-flow')).toBe(false)
      expect(getFeatureFlagValueSpy).toHaveBeenCalledWith(
        'release-ux-ai-8166-enable-claimflow-version'
      )

      // The single-flag refresh triggered above resolves asynchronously and
      // updates the observable map; a subsequent check should now succeed.
      await Promise.resolve()
      await Promise.resolve()

      expect(rbacStore.userCanAccessRoute('/claim-flow')).toBe(true)
    })

    it('should deny access to claim flow index route when feature flags are disabled', async () => {
      const environment = testContext.createEnvironment()

      environment.spies.featureFlagsRestService
        .spyFor('getFeatureFlags')
        .mockResolvedValue({
          'release-ux-ai-8166-enable-claimflow-version': {
            versions: [
              { value: 1, enabled: false },
              { value: 2, enabled: false }
            ],
            defaultVersion: 1
          }
        })

      const { rbacStore, userStore } = testContext.createStores()

      userStore.setUser(mockUser)
      await rbacStore.fetchFeatureFlags()

      expect(rbacStore.userCanAccessRoute('/claim-flow/')).toBe(false)
    })

    it('should deny access to claim flow detail routes when feature flags are disabled', async () => {
      const environment = testContext.createEnvironment()

      environment.spies.featureFlagsRestService
        .spyFor('getFeatureFlags')
        .mockResolvedValue({
          'release-ux-ai-8166-enable-claimflow-version': {
            versions: [
              { value: 1, enabled: false },
              { value: 2, enabled: false }
            ],
            defaultVersion: 1
          }
        })

      const { rbacStore, userStore } = testContext.createStores()

      userStore.setUser(mockUser)
      await rbacStore.fetchFeatureFlags()

      expect(rbacStore.userCanAccessRoute('/claim-flow/1')).toBe(false)
      expect(rbacStore.userCanAccessRoute('/claim-flow/1/$id')).toBe(false)
    })

    it('should match wildcard routes', async () => {
      const { rbacStore, userStore } = testContext.createStores()

      userStore.setUser(mockUser)

      expect(
        rbacStore.userCanAccessRoute('/ehr-connection/organization/create')
      ).toBe(true)
    })

    describe('claim flow versioned routing', () => {
      it('should allow access when only v1 flag is enabled', async () => {
        const environment = testContext.createEnvironment()

        environment.spies.featureFlagsRestService
          .spyFor('getFeatureFlags')
          .mockResolvedValue({
            'release-ux-ai-8166-enable-claimflow-version': {
              versions: [
                { value: 1, enabled: true },
                { value: 2, enabled: false }
              ],
              defaultVersion: 1
            }
          })

        const { rbacStore, userStore } = testContext.createStores()

        userStore.setUser(mockUser)
        await rbacStore.fetchFeatureFlags()

        expect(rbacStore.userCanAccessRoute('/claim-flow')).toBe(true)
      })

      it('should allow access when only v2 flag is enabled', async () => {
        const environment = testContext.createEnvironment()

        environment.spies.featureFlagsRestService
          .spyFor('getFeatureFlags')
          .mockResolvedValue({
            'release-ux-ai-8166-enable-claimflow-version': {
              versions: [
                { value: 1, enabled: false },
                { value: 2, enabled: true }
              ],
              defaultVersion: 2
            }
          })

        const { rbacStore, userStore } = testContext.createStores()

        userStore.setUser(mockUser)
        await rbacStore.fetchFeatureFlags()

        expect(rbacStore.userCanAccessRoute('/claim-flow')).toBe(true)
      })

      it('should allow access when both version flags are enabled', async () => {
        const environment = testContext.createEnvironment()

        environment.spies.featureFlagsRestService
          .spyFor('getFeatureFlags')
          .mockResolvedValue({
            'release-ux-ai-8166-enable-claimflow-version': {
              versions: [
                { value: 1, enabled: true },
                { value: 2, enabled: true }
              ],
              defaultVersion: 2
            }
          })

        const { rbacStore, userStore } = testContext.createStores()

        userStore.setUser(mockUser)
        await rbacStore.fetchFeatureFlags()

        expect(rbacStore.userCanAccessRoute('/claim-flow')).toBe(true)
      })

      it('should deny access when all version flags are disabled', async () => {
        const environment = testContext.createEnvironment()

        environment.spies.featureFlagsRestService
          .spyFor('getFeatureFlags')
          .mockResolvedValue({
            'release-ux-ai-8166-enable-claimflow-version': {
              versions: [
                { value: 1, enabled: false },
                { value: 2, enabled: false }
              ],
              defaultVersion: 1
            }
          })

        const { rbacStore, userStore } = testContext.createStores()

        userStore.setUser(mockUser)
        await rbacStore.fetchFeatureFlags()

        expect(rbacStore.userCanAccessRoute('/claim-flow')).toBe(false)
      })

      it('should deny v2 claim-flow paths when only v1 flag is enabled', async () => {
        const environment = testContext.createEnvironment()

        environment.spies.featureFlagsRestService
          .spyFor('getFeatureFlags')
          .mockResolvedValue({
            'release-ux-ai-8166-enable-claimflow-version': {
              versions: [
                { value: 1, enabled: true },
                { value: 2, enabled: false }
              ],
              defaultVersion: 1
            }
          })

        const { rbacStore, userStore } = testContext.createStores()

        userStore.setUser(mockUser)
        await rbacStore.fetchFeatureFlags()

        expect(rbacStore.userCanAccessRoute('/claim-flow/2')).toBe(false)
        expect(
          rbacStore.userCanAccessRoute('/claim-flow/2/encounters/abc')
        ).toBe(false)
        expect(rbacStore.userCanAccessRoute('/claim-flow/2/claims/abc')).toBe(
          false
        )
        expect(rbacStore.userCanAccessRoute('/claim-flow/2/services/abc')).toBe(
          false
        )
      })

      it('should allow v2 claim-flow paths when v2 flag is enabled', async () => {
        const environment = testContext.createEnvironment()

        environment.spies.featureFlagsRestService
          .spyFor('getFeatureFlags')
          .mockResolvedValue({
            'release-ux-ai-8166-enable-claimflow-version': {
              versions: [
                { value: 1, enabled: false },
                { value: 2, enabled: true }
              ],
              defaultVersion: 2
            }
          })

        const { rbacStore, userStore } = testContext.createStores()

        userStore.setUser(mockUser)
        await rbacStore.fetchFeatureFlags()

        expect(rbacStore.userCanAccessRoute('/claim-flow/2')).toBe(true)
        expect(
          rbacStore.userCanAccessRoute('/claim-flow/2/encounters/abc')
        ).toBe(true)
        expect(rbacStore.userCanAccessRoute('/claim-flow/2/claims/abc')).toBe(
          true
        )
        expect(rbacStore.userCanAccessRoute('/claim-flow/2/services/abc')).toBe(
          true
        )
      })
    })

    it('should respect explicit route permissions', () => {
      const { rbacStore, userStore } = testContext.createStores()

      userStore.setUser(mockUser)

      expect(rbacStore.userCanAccessRoute('/true-pay/contracts')).toBe(false)
    })
  })

  describe('fetchFeatureFlags', () => {
    it('should fetch and set feature flags from API', async () => {
      const environment = testContext.createEnvironment()

      const mockFlags = {
        'release-ux-ai-5377-claim-flow': true
      }

      environment.spies.featureFlagsRestService
        .spyFor('getFeatureFlags')
        .mockResolvedValue(mockFlags)

      const { rbacStore } = testContext.createStores()

      await rbacStore.fetchFeatureFlags()

      expect(rbacStore.featureFlags).toEqual(mockFlags)
    })

    it('should handle API errors gracefully', async () => {
      const environment = testContext.createEnvironment()

      environment.spies.featureFlagsRestService
        .spyFor('getFeatureFlags')
        .mockRejectedValue(new Error('Network error'))

      const { rbacStore } = testContext.createStores()

      await rbacStore.fetchFeatureFlags()

      expect(rbacStore.loader.isError).toBe(true)
      expect(rbacStore.loader.isLoading).toBe(false)
    })

    it('should apply FEATURE_FLAG_OVERRIDES values after fetching flags', async () => {
      const { rbacStore } = testContext.createStores({
        partialConfig: {
          DEV: true,
          FEATURE_FLAG_OVERRIDES: 'release-ux-ai-5377-claim-flow:true'
        }
      })

      testContext
        .createEnvironment()
        .spies.featureFlagsRestService.spyFor('getFeatureFlags')
        .mockResolvedValue({
          'release-ux-ai-5377-claim-flow': false
        })

      await rbacStore.fetchFeatureFlags()

      expect(
        rbacStore.isFeatureFlagEnabled('release-ux-ai-5377-claim-flow')
      ).toBe(true)
    })

    it('should apply numeric FEATURE_FLAG_OVERRIDES to version flags', async () => {
      const { rbacStore, userStore } = testContext.createStores({
        partialConfig: {
          DEV: true,
          FEATURE_FLAG_OVERRIDES:
            'release-ux-ai-8166-enable-claimflow-version:2'
        }
      })

      testContext
        .createEnvironment()
        .spies.featureFlagsRestService.spyFor('getFeatureFlags')
        .mockResolvedValue({
          'release-ux-ai-8166-enable-claimflow-version': {
            versions: [
              { value: 1, enabled: true },
              { value: 2, enabled: false }
            ],
            defaultVersion: 1
          }
        })

      userStore.setUser({
        name: 'Test User',
        email: 'test@example.com',
        roles: [USER_ROLES.ADMIN],
        active: true
      })

      await rbacStore.fetchFeatureFlags()

      expect(rbacStore.userCanAccessRoute('/claim-flow/1')).toBe(false)
      expect(rbacStore.userCanAccessRoute('/claim-flow/2')).toBe(true)
    })

    it('should keep override value after single-flag refresh updates', async () => {
      const { rbacStore } = testContext.createStores({
        partialConfig: {
          DEV: true,
          FEATURE_FLAG_OVERRIDES: 'release-ux-ai-5377-claim-flow:true'
        }
      })

      const environment = testContext.createEnvironment()

      environment.spies.featureFlagsRestService
        .spyFor('getFeatureFlags')
        .mockResolvedValue({
          'release-ux-ai-5377-claim-flow': false
        })

      environment.spies.featureFlagsRestService
        .spyFor('getFeatureFlagValue')
        .mockResolvedValue({
          featureFlagKey: 'release-ux-ai-5377-claim-flow',
          value: false
        })

      await rbacStore.fetchFeatureFlags()

      // Triggers the single-flag refresh path; override should still win.
      rbacStore.getFeatureFlagValue('release-ux-ai-5377-claim-flow')

      expect(
        rbacStore.isFeatureFlagEnabled('release-ux-ai-5377-claim-flow')
      ).toBe(true)
    })

    it('should ignore FEATURE_FLAG_OVERRIDES outside DEV mode', async () => {
      const { rbacStore } = testContext.createStores({
        partialConfig: {
          DEV: false,
          FEATURE_FLAG_OVERRIDES: 'release-ux-ai-5377-claim-flow:true'
        }
      })

      testContext
        .createEnvironment()
        .spies.featureFlagsRestService.spyFor('getFeatureFlags')
        .mockResolvedValue({
          'release-ux-ai-5377-claim-flow': false
        })

      await rbacStore.fetchFeatureFlags()

      expect(
        rbacStore.isFeatureFlagEnabled('release-ux-ai-5377-claim-flow')
      ).toBe(false)
    })
  })

  describe('getFeatureFlagValue', () => {
    it('should return values of different types from observable', async () => {
      const environment = testContext.createEnvironment()

      environment.spies.featureFlagsRestService
        .spyFor('getFeatureFlags')
        .mockResolvedValue({
          'release-ux-ai-test-bool': true,
          'release-ux-ai-test-string': 'test-value',
          'release-ux-ai-test-number': 42,
          'release-ux-ai-test-object': { key: 'value' },
          'release-ux-ai-test-null': null
        })

      const { rbacStore } = testContext.createStores()

      await rbacStore.fetchFeatureFlags()

      // These keys are intentionally NOT in the typed FeatureFlags schema: the
      // store supports dynamic flags at runtime, so the test casts the raw key
      // strings to the schema key union to exercise that loose-map behavior.
      const dynamicFlagKey = (key: string) =>
        key as FeatureFlagDomain.FeatureFlagKey

      expect(
        rbacStore.getFeatureFlagValue(dynamicFlagKey('release-ux-ai-test-bool'))
      ).toBe(true)
      expect(
        rbacStore.getFeatureFlagValue(
          dynamicFlagKey('release-ux-ai-test-string')
        )
      ).toBe('test-value')
      expect(
        rbacStore.getFeatureFlagValue(
          dynamicFlagKey('release-ux-ai-test-number')
        )
      ).toBe(42)
      expect(
        rbacStore.getFeatureFlagValue(
          dynamicFlagKey('release-ux-ai-test-object')
        )
      ).toEqual({ key: 'value' })
      expect(
        rbacStore.getFeatureFlagValue(dynamicFlagKey('release-ux-ai-test-null'))
      ).toBeNull()
      expect(
        rbacStore.getFeatureFlagValue(
          dynamicFlagKey('release-ux-ai-nonexistent')
        )
      ).toBeUndefined()
    })

    it('should debounce refresh API calls', () => {
      const environment = testContext.createEnvironment()

      const getFeatureFlagValueSpy = environment.spies.featureFlagsRestService
        .spyFor('getFeatureFlagValue')
        .mockResolvedValue({
          featureFlagKey: 'release-ux-ai-5377-claim-flow',
          value: true
        })

      const { rbacStore } = testContext.createStores()

      rbacStore.getFeatureFlagValue('release-ux-ai-5377-claim-flow')
      rbacStore.getFeatureFlagValue('release-ux-ai-5377-claim-flow')

      expect(getFeatureFlagValueSpy).toHaveBeenCalledTimes(1)
    })
  })
})
