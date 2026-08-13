/** biome-ignore-all lint/suspicious/noExplicitAny: Tests use feature flag keys not in the typed schema to verify dynamic flag behavior. The 'as any' casts bypass strict type checking for test-only flags. */
import { beforeEach, describe, expect, it } from 'vitest'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { ROUTES } from '@/src/config/routeConstants'
import { USER_ROLES } from '@/src/constants/UserRoles'
import { createTestContext } from '@/src/test/createTestContext'

describe('RbacStore', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll()
  })

  describe('userCan', () => {
    it('should respect feature flags', async () => {
      const environment = testContext.createEnvironment()

      environment.spies.featureFlagsRestService
        .spyFor('getFeatureFlags')
        .mockResolvedValue({
          'release-ux-ai-5377-claim-flow': true
        })

      const { rbacStore, userStore } = testContext.createStores()

      const mockUser: UserDomain.UserAccount = {
        name: 'Test User',
        email: 'test@example.com',
        roles: [USER_ROLES.ADMIN],
        active: true
      }

      userStore.setUser(mockUser)
      await rbacStore.fetchFeatureFlags()

      expect(rbacStore.userCan('viewRoute:/claim-flow')).toBe(true)
    })

    it('should check admin role for onboarding', async () => {
      const environment = testContext.createEnvironment()

      environment.spies.featureFlagsRestService
        .spyFor('getFeatureFlags')
        .mockResolvedValue({
          'release-ux-ai-4380-initial-user-onboarding-saas': true
        })

      const { rbacStore, userStore } = testContext.createStores()

      await rbacStore.fetchFeatureFlags()

      const adminUser: UserDomain.UserAccount = {
        name: 'Admin User',
        email: 'admin@example.com',
        roles: [USER_ROLES.ADMIN],
        active: true
      }

      userStore.setUser(adminUser)
      expect(rbacStore.userCan('viewRoute:/onboarding')).toBe(true)

      const nonAdminUser: UserDomain.UserAccount = {
        name: 'Regular User',
        email: 'user@example.com',
        roles: [USER_ROLES.VIEWER],
        active: true
      }

      userStore.setUser(nonAdminUser)
      expect(rbacStore.userCan('viewRoute:/onboarding')).toBe(false)
    })
  })

  describe('userCanAccessRoute', () => {
    it('should allow access by default when no permission mapping exists', () => {
      const { rbacStore, userStore } = testContext.createStores()

      const mockUser: UserDomain.UserAccount = {
        name: 'Test User',
        email: 'test@example.com',
        roles: [USER_ROLES.ADMIN],
        active: true
      }

      userStore.setUser(mockUser)

      expect(rbacStore.userCanAccessRoute(ROUTES.LOGIN)).toBe(true)
    })

    it('should allow anonymous access to unmapped routes', () => {
      const { rbacStore } = testContext.createStores()

      expect(rbacStore.userCanAccessRoute(ROUTES.LOGIN)).toBe(true)
    })

    it('should respect feature flags for mapped routes', async () => {
      const environment = testContext.createEnvironment()

      environment.spies.featureFlagsRestService
        .spyFor('getFeatureFlags')
        .mockResolvedValue({
          'release-ux-ai-5377-claim-flow': true
        })

      const { rbacStore, userStore } = testContext.createStores()

      const mockUser: UserDomain.UserAccount = {
        name: 'Test User',
        email: 'test@example.com',
        roles: [USER_ROLES.ADMIN],
        active: true
      }

      userStore.setUser(mockUser)
      await rbacStore.fetchFeatureFlags()

      expect(rbacStore.userCanAccessRoute(ROUTES.CLAIM_FLOW_BASE)).toBe(true)
    })

    it('should deny access when feature flag is disabled', async () => {
      const environment = testContext.createEnvironment()

      environment.spies.featureFlagsRestService
        .spyFor('getFeatureFlags')
        .mockResolvedValue({
          'release-ux-ai-5377-claim-flow': false
        })

      const { rbacStore, userStore } = testContext.createStores()

      const mockUser: UserDomain.UserAccount = {
        name: 'Test User',
        email: 'test@example.com',
        roles: [USER_ROLES.ADMIN],
        active: true
      }

      userStore.setUser(mockUser)
      await rbacStore.fetchFeatureFlags()

      expect(rbacStore.userCanAccessRoute(ROUTES.CLAIM_FLOW_BASE)).toBe(false)
    })

    it('should match wildcard routes', async () => {
      const environment = testContext.createEnvironment()

      environment.spies.featureFlagsRestService
        .spyFor('getFeatureFlags')
        .mockResolvedValue({
          'release-ux-ai-4019-ehr-connection': true
        })

      const { rbacStore, userStore } = testContext.createStores()

      const mockUser: UserDomain.UserAccount = {
        name: 'Test User',
        email: 'test@example.com',
        roles: [USER_ROLES.ADMIN],
        active: true
      }

      userStore.setUser(mockUser)
      await rbacStore.fetchFeatureFlags()

      expect(
        rbacStore.userCanAccessRoute('/ehr-connection/organization/create')
      ).toBe(true)
    })

    it('should respect explicit route permissions', () => {
      const { rbacStore, userStore } = testContext.createStores()

      const mockUser: UserDomain.UserAccount = {
        name: 'Test User',
        email: 'test@example.com',
        roles: [USER_ROLES.ADMIN],
        active: true
      }

      userStore.setUser(mockUser)

      expect(rbacStore.userCanAccessRoute(ROUTES.TRUE_PAY_CONTRACTS)).toBe(
        false
      )
    })
  })

  describe('fetchFeatureFlags', () => {
    it('should fetch and set feature flags from API', async () => {
      const environment = testContext.createEnvironment()

      const mockFlags = {
        'release-ux-ai-5377-claim-flow': true,
        'release-ux-ai-4019-ehr-connection': false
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

      expect(
        rbacStore.getFeatureFlagValue('release-ux-ai-test-bool' as any)
      ).toBe(true)
      expect(
        rbacStore.getFeatureFlagValue('release-ux-ai-test-string' as any)
      ).toBe('test-value')
      expect(
        rbacStore.getFeatureFlagValue('release-ux-ai-test-number' as any)
      ).toBe(42)
      expect(
        rbacStore.getFeatureFlagValue('release-ux-ai-test-object' as any)
      ).toEqual({ key: 'value' })
      expect(
        rbacStore.getFeatureFlagValue('release-ux-ai-test-null' as any)
      ).toBeNull()
      expect(
        rbacStore.getFeatureFlagValue('release-ux-ai-nonexistent' as any)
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
