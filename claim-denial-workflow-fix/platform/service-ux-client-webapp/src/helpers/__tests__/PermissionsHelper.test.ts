import { describe, expect, it } from 'vitest'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { USER_ROLES } from '@/src/constants/UserRoles'
import {
  PermissionsHelper,
  pathnameToAbility
} from '@/src/helpers/PermissionsHelper'
import { ROUTES } from '@/src/routes/config/routeConstants'

const mockUser: UserDomain.UserAccount = {
  name: 'Test User',
  email: 'test@example.com',
  roles: [USER_ROLES.ADMIN],
  active: true
}

const mockConfig = {
  SHOW_ALL_NOT_IMPLEMENTED: false,
  FORCE_FEATURES_ENABLED: [] as string[],
  FORCE_FEATURES_DISABLED: [] as string[]
}

describe('PermissionsHelper', () => {
  describe('constructor and basic functionality', () => {
    it('should create an instance with config and feature flags', () => {
      const helper = new PermissionsHelper(mockConfig, {})
      expect(helper).toBeInstanceOf(PermissionsHelper)
    })

    it('should update config when updateConfig is called', () => {
      const helper = new PermissionsHelper(mockConfig, {})
      const newConfig = { ...mockConfig, SHOW_ALL_NOT_IMPLEMENTED: true }

      helper.updateConfig(newConfig)

      // Should now return true for any ability due to SHOW_ALL_NOT_IMPLEMENTED
      expect(helper.userCan('viewRoute:/claim-flow', mockUser)).toBe(true)
    })

    it('should update feature flags when updateFeatureFlags is called', () => {
      const helper = new PermissionsHelper(mockConfig, {})

      helper.updateFeatureFlags({ releaseUxAi5377ClaimFlow: true })

      expect(helper.userCan('viewRoute:/claim-flow', mockUser)).toBe(true)
    })
  })

  describe('userCan method', () => {
    it('should return true when SHOW_ALL_NOT_IMPLEMENTED is enabled', () => {
      const config = { ...mockConfig, SHOW_ALL_NOT_IMPLEMENTED: true }
      const helper = new PermissionsHelper(config, {})

      expect(helper.userCan('viewRoute:/claim-flow', mockUser)).toBe(true)
      expect(helper.userCan('viewRoute:/health-status', mockUser)).toBe(true)
    })

    it('should respect feature flags for basic abilities', () => {
      const helper = new PermissionsHelper(mockConfig, {
        releaseUxAi5377ClaimFlow: true
      })

      expect(helper.userCan('viewRoute:/claim-flow', mockUser)).toBe(true)
    })

    it('should respect FORCE_FEATURES_DISABLED', () => {
      const config = {
        ...mockConfig,
        FORCE_FEATURES_DISABLED: ['releaseUxAi5377ClaimFlow']
      }
      const helper = new PermissionsHelper(config, {
        releaseUxAi5377ClaimFlow: true // This should be overridden
      })

      expect(helper.userCan('viewRoute:/claim-flow', mockUser)).toBe(false)
    })

    it('should respect FORCE_FEATURES_ENABLED', () => {
      const config = {
        ...mockConfig,
        FORCE_FEATURES_ENABLED: ['releaseUxAi5377ClaimFlow']
      }
      const helper = new PermissionsHelper(config, {
        releaseUxAi5377ClaimFlow: false // This should be overridden
      })

      expect(helper.userCan('viewRoute:/claim-flow', mockUser)).toBe(true)
    })

    it('should check admin role for onboarding abilities', () => {
      const adminUser = { ...mockUser, roles: [USER_ROLES.ADMIN] }
      const nonAdminUser = { ...mockUser, roles: [USER_ROLES.VIEWER] }

      const helper = new PermissionsHelper(mockConfig, {
        releaseUxAi4380InitialUserOnboardingSaas: true
      })

      expect(helper.userCan('viewRoute:/onboarding', adminUser)).toBe(true)
      expect(helper.userCan('viewRoute:/onboarding', nonAdminUser)).toBe(false)
    })

    it('should handle exhaustive ability checking', () => {
      const helper = new PermissionsHelper(mockConfig, {})

      // viewRoute:/health-status should always return false
      expect(helper.userCan('viewRoute:/health-status', mockUser)).toBe(false)
    })
  })

  describe('anonymousUserCan method', () => {
    it('should return false for abilities not in ANONYMOUS_USER_ABILITIES', () => {
      const helper = new PermissionsHelper(mockConfig, {})

      expect(helper.anonymousUserCan('viewRoute:/claim-flow')).toBe(false)
      expect(helper.anonymousUserCan('viewRoute:/onboarding')).toBe(false)
    })

    it('should return true for SHOW_ALL_NOT_IMPLEMENTED even for non-anonymous abilities', () => {
      const config = { ...mockConfig, SHOW_ALL_NOT_IMPLEMENTED: true }
      const helper = new PermissionsHelper(config, {})

      expect(helper.anonymousUserCan('viewRoute:/claim-flow')).toBe(true)
    })

    it('should handle VIEW_LOGIN_DOCUMENTATION for anonymous users', () => {
      const helper = new PermissionsHelper(mockConfig, {
        releaseUxAi570LoginDocumentation: true
      })

      expect(helper.anonymousUserCan('VIEW_LOGIN_DOCUMENTATION')).toBe(true)
    })
  })

  describe('userCanAccessRoute method', () => {
    it('should allow access by default when no permission mapping exists', () => {
      const helper = new PermissionsHelper(mockConfig, {})

      // Routes with no ability mapping should allow access by default
      expect(helper.userCanAccessRoute(mockUser, true, ROUTES.LOGIN)).toBe(true)
      expect(helper.userCanAccessRoute(null, false, ROUTES.LOGIN_RETURN)).toBe(
        true
      )
    })

    it('should use convention-based mapping for routes', () => {
      const helper = new PermissionsHelper(mockConfig, {
        releaseUxAi5377ClaimFlow: true
      })

      // /claim-flow should map to viewRoute:/claim-flow ability
      expect(
        helper.userCanAccessRoute(mockUser, true, ROUTES.CLAIM_FLOW_BASE)
      ).toBe(true)
    })

    it('should deny access when route has permission mapping but user lacks permission', () => {
      const helper = new PermissionsHelper(mockConfig, {
        releaseUxAi5377ClaimFlow: false
      })

      // /claim-flow requires ability but user doesn't have it
      expect(
        helper.userCanAccessRoute(mockUser, true, ROUTES.CLAIM_FLOW_BASE)
      ).toBe(false)
    })
  })
})

describe('pathnameToAbility function', () => {
  it('should convert pathname to routeId ability format correctly', () => {
    expect(pathnameToAbility(ROUTES.CLAIM_FLOW_BASE)).toBe(
      `viewRoute:${ROUTES.CLAIM_FLOW_BASE}`
    )
    expect(pathnameToAbility(ROUTES.EHR_CONNECTION)).toBe(
      `viewRoute:${ROUTES.EHR_CONNECTION}`
    )
    expect(pathnameToAbility(ROUTES.ONBOARDING)).toBe(
      `viewRoute:${ROUTES.ONBOARDING}`
    )
  })

  it('should return null for unmappable pathnames', () => {
    expect(pathnameToAbility('/unknown-route')).toBe(null)
    expect(pathnameToAbility('/random-path')).toBe(null)
  })

  it('should handle complex pathnames', () => {
    expect(pathnameToAbility(ROUTES.SECURITY_SETTINGS)).toBe(
      `viewRoute:${ROUTES.SECURITY_SETTINGS}`
    )
  })
})
