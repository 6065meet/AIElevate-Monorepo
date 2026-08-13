import {
  pathnameToAbility,
  routePermissions
} from '../../helpers/PermissionsHelper'

describe('pathnameToAbility', () => {
  it('should convert pathname to routeId format', () => {
    expect(pathnameToAbility('/claim-flow')).toBe('viewRoute:/claim-flow')
    expect(pathnameToAbility('/health-status')).toBe('viewRoute:/health-status')
    expect(pathnameToAbility('/ehr-connection')).toBe(
      'viewRoute:/ehr-connection'
    )
  })

  it('should return null for nested paths that rely on wildcard', () => {
    // This path is covered by wildcard 'viewRoute:/ehr-connection/*' not exact match
    expect(
      pathnameToAbility('/ehr-connection/organization/$organizationId/edit')
    ).toBe(null)
  })

  it('should return null for non-existent route abilities', () => {
    expect(pathnameToAbility('/non-existent-route')).toBe(null)
    expect(pathnameToAbility('/dashboard')).toBe(null) // No viewRoute:/dashboard defined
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
      '/special-route': 'EXPORT_DASHBOARD_PDF'
    }
    expect(testPermissions['/special-route']).toBe('EXPORT_DASHBOARD_PDF')
  })
})
