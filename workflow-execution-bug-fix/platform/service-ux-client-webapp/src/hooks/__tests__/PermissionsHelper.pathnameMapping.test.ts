import {
  Ability,
  pathnameToAbility,
  routePermissions
} from '../../helpers/PermissionsHelper'

describe('pathnameToAbility', () => {
  it('should convert kebab-case pathname to snake_case ability', () => {
    expect(pathnameToAbility('/claim-flow')).toBe(Ability.VIEW_CLAIM_FLOW)
    expect(pathnameToAbility('/health-status')).toBe(Ability.VIEW_HEALTH_STATUS)
  })

  it('should convert login-documentation path to VIEW_LOGIN_DOCUMENTATION ability', () => {
    expect(pathnameToAbility('/login-documentation')).toBe(
      Ability.VIEW_LOGIN_DOCUMENTATION
    )
  })

  it('should handle single word paths', () => {
    // This would work if we had an ability like VIEW_DASHBOARD
    expect(pathnameToAbility('/dashboard')).toBe(null) // Returns null since Ability.VIEW_DASHBOARD doesn't exist
  })

  it('should handle multi-segment paths', () => {
    // This would work if we had an ability like VIEW_USER_PROFILE
    expect(pathnameToAbility('/user-profile')).toBe(null) // Returns null since Ability.VIEW_USER_PROFILE doesn't exist
  })

  it('should return null for non-existent abilities', () => {
    expect(pathnameToAbility('/non-existent-route')).toBe(null)
  })

  it('should handle empty or root paths', () => {
    expect(pathnameToAbility('/')).toBe(null)
    expect(pathnameToAbility('')).toBe(null)
  })
})

describe('routePermissions', () => {
  it('should allow adding new explicit route mappings', () => {
    // This demonstrates how to add new explicit mappings
    const testPermissions = {
      ...routePermissions,
      '/special-route': Ability.EXPORT_DASHBOARD_PDF
    }
    expect(testPermissions['/special-route']).toBe(Ability.EXPORT_DASHBOARD_PDF)
  })
})
