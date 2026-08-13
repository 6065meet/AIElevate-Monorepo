import { ROUTES } from '@/src/routes/config/routeConstants'
import {
  pathnameToAbility,
  routePermissions
} from '../../helpers/PermissionsHelper'

describe('pathnameToAbility', () => {
  it('should convert pathname to routeId format', () => {
    expect(pathnameToAbility(ROUTES.CLAIM_FLOW_BASE)).toBe(
      `viewRoute:${ROUTES.CLAIM_FLOW_BASE}`
    )
    expect(pathnameToAbility(ROUTES.HEALTH_STATUS)).toBe(
      `viewRoute:${ROUTES.HEALTH_STATUS}`
    )
    expect(pathnameToAbility(ROUTES.EHR_CONNECTION)).toBe(
      `viewRoute:${ROUTES.EHR_CONNECTION}`
    )
  })

  it('should return null for nested paths that rely on wildcard', () => {
    // This path is covered by wildcard 'viewRoute:/ehr-connection/*' not exact match
    expect(pathnameToAbility(ROUTES.EHR_CONNECTION_EDIT)).toBe(null)
  })

  it('should return null for non-existent route abilities', () => {
    expect(pathnameToAbility('/non-existent-route')).toBe(null)
    expect(pathnameToAbility(ROUTES.DASHBOARD)).toBe(null) // No viewRoute:/dashboard defined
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
