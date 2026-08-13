import { describe, expect, it } from 'vitest'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { USER_ROLES } from '@/src/constants/UserRoles'
import {
  Ability,
  PermissionsHelper,
  pathnameToAbility
} from '@/src/helpers/PermissionsHelper'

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
      expect(helper.userCan(Ability.VIEW_CLAIM_FLOW, mockUser)).toBe(true)
    })

    it('should update feature flags when updateFeatureFlags is called', () => {
      const helper = new PermissionsHelper(mockConfig, {})

      helper.updateFeatureFlags({ releaseUxAi5377ClaimFlow: true })

      expect(helper.userCan(Ability.VIEW_CLAIM_FLOW, mockUser)).toBe(true)
    })
  })

  describe('userCan method', () => {
    it('should return true when SHOW_ALL_NOT_IMPLEMENTED is enabled', () => {
      const config = { ...mockConfig, SHOW_ALL_NOT_IMPLEMENTED: true }
      const helper = new PermissionsHelper(config, {})

      expect(helper.userCan(Ability.VIEW_CLAIM_FLOW, mockUser)).toBe(true)
      expect(helper.userCan(Ability.VIEW_HEALTH_STATUS, mockUser)).toBe(true)
    })

    it('should respect feature flags for basic abilities', () => {
      const helper = new PermissionsHelper(mockConfig, {
        releaseUxAi5377ClaimFlow: true
      })

      expect(helper.userCan(Ability.VIEW_CLAIM_FLOW, mockUser)).toBe(true)
    })

    it('should respect FORCE_FEATURES_DISABLED', () => {
      const config = {
        ...mockConfig,
        FORCE_FEATURES_DISABLED: ['releaseUxAi5377ClaimFlow']
      }
      const helper = new PermissionsHelper(config, {
        releaseUxAi5377ClaimFlow: true // This should be overridden
      })

      expect(helper.userCan(Ability.VIEW_CLAIM_FLOW, mockUser)).toBe(false)
    })

    it('should respect FORCE_FEATURES_ENABLED', () => {
      const config = {
        ...mockConfig,
        FORCE_FEATURES_ENABLED: ['releaseUxAi5377ClaimFlow']
      }
      const helper = new PermissionsHelper(config, {
        releaseUxAi5377ClaimFlow: false // This should be overridden
      })

      expect(helper.userCan(Ability.VIEW_CLAIM_FLOW, mockUser)).toBe(true)
    })

    it('should check admin role for onboarding abilities', () => {
      const adminUser = { ...mockUser, roles: [USER_ROLES.ADMIN] }
      const nonAdminUser = { ...mockUser, roles: [USER_ROLES.VIEWER] }

      const helper = new PermissionsHelper(mockConfig, {
        releaseUxAi4380InitialUserOnboardingSaas: true
      })

      expect(helper.userCan(Ability.VIEW_ONBOARDING, adminUser)).toBe(true)
      expect(helper.userCan(Ability.VIEW_ONBOARDING, nonAdminUser)).toBe(false)
    })

    it('should handle exhaustive ability checking', () => {
      const helper = new PermissionsHelper(mockConfig, {})

      // VIEW_HEALTH_STATUS should always return false
      expect(helper.userCan(Ability.VIEW_HEALTH_STATUS, mockUser)).toBe(false)

      // VIEW_HELP_LINK should always return false
      expect(helper.userCan(Ability.VIEW_HELP_LINK, mockUser)).toBe(false)
    })
  })

  describe('anonymousUserCan method', () => {
    it('should return false for abilities not in ANONYMOUS_USER_ABILITIES', () => {
      const helper = new PermissionsHelper(mockConfig, {})

      expect(helper.anonymousUserCan(Ability.VIEW_CLAIM_FLOW)).toBe(false)
      expect(helper.anonymousUserCan(Ability.VIEW_ONBOARDING)).toBe(false)
    })

    it('should return true for SHOW_ALL_NOT_IMPLEMENTED even for non-anonymous abilities', () => {
      const config = { ...mockConfig, SHOW_ALL_NOT_IMPLEMENTED: true }
      const helper = new PermissionsHelper(config, {})

      expect(helper.anonymousUserCan(Ability.VIEW_CLAIM_FLOW)).toBe(true)
    })

    it('should handle VIEW_LOGIN_DOCUMENTATION for anonymous users', () => {
      const helper = new PermissionsHelper(mockConfig, {
        releaseUxAi570LoginDocumentation: true
      })

      expect(helper.anonymousUserCan(Ability.VIEW_LOGIN_DOCUMENTATION)).toBe(
        true
      )
    })
  })

  describe('userCanAccessRoute method', () => {
    it('should allow access by default when no permission mapping exists', () => {
      const helper = new PermissionsHelper(mockConfig, {})

      expect(helper.userCanAccessRoute(mockUser, true, '/unknown-route')).toBe(
        true
      )
      expect(helper.userCanAccessRoute(null, false, '/unknown-route')).toBe(
        true
      )
    })

    it('should use convention-based mapping for routes', () => {
      const helper = new PermissionsHelper(mockConfig, {
        releaseUxAi5377ClaimFlow: true
      })

      // /claim-flow should map to VIEW_CLAIM_FLOW
      expect(helper.userCanAccessRoute(mockUser, true, '/claim-flow')).toBe(
        true
      )
    })

    it('should check anonymous permissions for unauthenticated users', () => {
      const helper = new PermissionsHelper(mockConfig, {
        releaseUxAi570LoginDocumentation: true
      })

      // Should work for routes that map to anonymous-allowed abilities
      expect(
        helper.userCanAccessRoute(null, false, '/login-documentation')
      ).toBe(true)
    })
  })
})

describe('pathnameToAbility function', () => {
  it('should convert pathname to ability correctly', () => {
    expect(pathnameToAbility('/claim-flow')).toBe(Ability.VIEW_CLAIM_FLOW)
    expect(pathnameToAbility('/ehr-connection')).toBe(
      Ability.VIEW_EHR_CONNECTION
    )
    expect(pathnameToAbility('/onboarding')).toBe(Ability.VIEW_ONBOARDING)
  })

  it('should return null for unmappable pathnames', () => {
    expect(pathnameToAbility('/unknown-route')).toBe(null)
    expect(pathnameToAbility('/random-path')).toBe(null)
  })

  it('should handle complex pathnames with special characters', () => {
    expect(pathnameToAbility('/config/security-settings')).toBe(
      Ability.VIEW_CONFIG_SECURITY_SETTINGS
    )
    expect(pathnameToAbility('/ai-agent-logs')).toBe(Ability.VIEW_AI_AGENT_LOGS)
  })
})
