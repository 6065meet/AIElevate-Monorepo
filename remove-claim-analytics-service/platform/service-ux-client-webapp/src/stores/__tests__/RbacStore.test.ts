import { beforeEach, describe, expect, it } from 'vitest'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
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

      expect(rbacStore.userCanAccessRoute('/claim-flow')).toBe(true)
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

      expect(rbacStore.userCanAccessRoute('/claim-flow')).toBe(false)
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

      expect(rbacStore.userCanAccessRoute('/true-pay/contracts')).toBe(false)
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
})
