import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { USER_ROLES } from '@/src/constants/UserRoles'
import {
  findWildcardAbility,
  PermissionsHelper
} from '../../helpers/PermissionsHelper'

describe('findWildcardAbility', () => {
  it('should match nested paths with wildcard ability', () => {
    expect(findWildcardAbility('/ehr-connection/organization/create')).toBe(
      'viewRoute:/ehr-connection/*'
    )
    expect(
      findWildcardAbility('/ehr-connection/organization/$organizationId/edit')
    ).toBe('viewRoute:/ehr-connection/*')
    expect(
      findWildcardAbility('/ehr-connection/organization/$organizationId/test')
    ).toBe('viewRoute:/ehr-connection/*')
  })

  it('should return null for non-matching paths', () => {
    expect(findWildcardAbility('/claim-flow')).toBe(null)
    expect(findWildcardAbility('/claim-flow/')).toBe(null)
    expect(findWildcardAbility('/login')).toBe(null)
    expect(findWildcardAbility('/ehr-connection')).toBe(null) // exact match, not wildcard
  })

  it('should not match partial prefixes that are not actual routes', () => {
    // These are not actual routes in the application, so they won't match
    expect(findWildcardAbility('/ehr-connect')).toBe(null)
    expect(findWildcardAbility('/ehr-connections')).toBe(null)
  })

  it('should demonstrate wildcard flexibility with * at any position', () => {
    // Note: This test documents the capability even though we don't have
    // an example wildcard with * in the middle currently.
    // If we add 'viewRoute:/config/*/settings', it would match:
    // - /config/user/settings
    // - /config/admin/settings
    // This is why we use patterns like viewRoute:/ehr-connection/*
  })
})

describe('PermissionsHelper with wildcard abilities', () => {
  const mockUser: UserDomain.UserAccount = {
    name: 'Test User',
    email: 'test@example.com',
    roles: [USER_ROLES.USER],
    active: true
  }

  const mockFeatureFlags = {
    releaseUxAi4019EhrConnection: true
  }

  const config = {
    SHOW_ALL_NOT_IMPLEMENTED: false,
    FORCE_FEATURES_ENABLED: [],
    FORCE_FEATURES_DISABLED: []
  }

  it('should allow access to exact wildcard path when feature flag is enabled', () => {
    const helper = new PermissionsHelper(config, mockFeatureFlags)
    expect(helper.userCanAccessRoute(mockUser, true, '/ehr-connection')).toBe(
      true
    )
  })

  it('should allow access to nested wildcard paths when feature flag is enabled', () => {
    const helper = new PermissionsHelper(config, mockFeatureFlags)
    expect(
      helper.userCanAccessRoute(
        mockUser,
        true,
        '/ehr-connection/organization/create'
      )
    ).toBe(true)
    expect(
      helper.userCanAccessRoute(
        mockUser,
        true,
        '/ehr-connection/organization/$organizationId/edit'
      )
    ).toBe(true)
    expect(
      helper.userCanAccessRoute(
        mockUser,
        true,
        '/ehr-connection/organization/$organizationId/test'
      )
    ).toBe(true)
  })

  it('should deny access to wildcard paths when feature flag is disabled', () => {
    const helperWithoutFlag = new PermissionsHelper(config, {
      releaseUxAi4019EhrConnection: false
    })
    expect(
      helperWithoutFlag.userCanAccessRoute(mockUser, true, '/ehr-connection')
    ).toBe(false)
    expect(
      helperWithoutFlag.userCanAccessRoute(
        mockUser,
        true,
        '/ehr-connection/organization/create'
      )
    ).toBe(false)
    expect(
      helperWithoutFlag.userCanAccessRoute(
        mockUser,
        true,
        '/ehr-connection/organization/$organizationId/test'
      )
    ).toBe(false)
  })

  it('should prioritize exact convention-based abilities over wildcard', () => {
    const helper = new PermissionsHelper(config, mockFeatureFlags)
    // viewRoute:/ehr-connection exists as an exact ability, so it should be checked first
    // Both use the same feature flag, so the result should be the same
    expect(helper.userCanAccessRoute(mockUser, true, '/ehr-connection')).toBe(
      true
    )
  })

  it('should allow access via wildcard when no exact convention match exists', () => {
    const helper = new PermissionsHelper(config, mockFeatureFlags)
    // /ehr-connection/organization/create doesn't have an exact ability, but wildcard matches
    expect(
      helper.userCanAccessRoute(
        mockUser,
        true,
        '/ehr-connection/organization/create'
      )
    ).toBe(true)
  })

  it('should allow access to routes with no permission mapping', () => {
    const helper = new PermissionsHelper(config, mockFeatureFlags)
    // Routes that don't match any ability should allow access by default
    expect(helper.userCanAccessRoute(mockUser, true, '/login')).toBe(true)
    expect(helper.userCanAccessRoute(mockUser, true, '/login/return')).toBe(
      true
    )
    expect(helper.userCanAccessRoute(mockUser, true, '/config/accounts')).toBe(
      true
    )
  })
})
