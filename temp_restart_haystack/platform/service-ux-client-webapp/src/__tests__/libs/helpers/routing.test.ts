import { describe, expect, test } from 'vitest'
import { ROUTES } from '@/src/config/routeConstants'
import { routeIdToI18nKey } from '@/src/libs/helpers/routing'

describe('routeIdToI18nKey', () => {
  describe('basic functionality', () => {
    test('should handle undefined routeId', () => {
      expect(routeIdToI18nKey(undefined)).toBe('unknown')
    })

    test('should handle empty string routeId', () => {
      expect(routeIdToI18nKey('')).toBe('unknown')
    })

    test('should handle root path', () => {
      expect(routeIdToI18nKey('/')).toBe('routes.root')
    })

    test('should handle root path with custom prefix', () => {
      expect(routeIdToI18nKey('/', 'custom.')).toBe('custom.root')
    })
  })

  describe('path normalization', () => {
    test('should remove leading slash', () => {
      expect(routeIdToI18nKey(ROUTES.DASHBOARD)).toBe('routes.dashboard')
    })

    test('should handle path without leading slash', () => {
      expect(routeIdToI18nKey('dashboard')).toBe('routes.dashboard')
    })

    test('should remove trailing slash', () => {
      expect(routeIdToI18nKey('/dashboard/')).toBe('routes.dashboard')
      expect(routeIdToI18nKey('dashboard/')).toBe('routes.dashboard')
    })

    test('should handle multiple trailing slashes', () => {
      // Note: Function only removes one trailing slash, so multiple slashes create empty segments
      expect(routeIdToI18nKey('/dashboard///')).toBe('routes.dashboard..')
    })
  })

  describe('dollar sign removal', () => {
    test('should remove dollar signs from path', () => {
      expect(routeIdToI18nKey('/users/$id')).toBe('routes.users.id')
    })

    test('should remove multiple dollar signs', () => {
      expect(routeIdToI18nKey('/users/$id/claims/$claimId')).toBe(
        'routes.users.id.claims.claimId'
      )
    })

    test('should handle dollar signs at different positions', () => {
      expect(routeIdToI18nKey('/$dashboard/users/$id')).toBe(
        'routes.dashboard.users.id'
      )
    })
  })

  describe('slash to dot conversion', () => {
    test('should convert slashes to dots', () => {
      expect(routeIdToI18nKey('/dashboard/tools/overview')).toBe(
        'routes.dashboard.tools.overview'
      )
    })

    test('should handle multiple nested paths', () => {
      expect(routeIdToI18nKey('/admin/users/management/roles')).toBe(
        'routes.admin.users.management.roles'
      )
    })
  })

  describe('hyphenated to camelCase conversion', () => {
    test('should convert hyphenated segments to camelCase', () => {
      expect(routeIdToI18nKey('/user-management')).toBe('routes.userManagement')
    })

    test('should handle multiple hyphenated segments', () => {
      expect(routeIdToI18nKey('/user-management/role-assignments')).toBe(
        'routes.userManagement.roleAssignments'
      )
    })

    test('should handle mixed hyphenated and non-hyphenated segments', () => {
      expect(routeIdToI18nKey('/dashboard/user-management/overview')).toBe(
        'routes.dashboard.userManagement.overview'
      )
    })

    test('should handle multiple hyphens in a segment', () => {
      expect(routeIdToI18nKey('/multi-word-segment')).toBe(
        'routes.multiWordSegment'
      )
    })
  })

  describe('custom prefix', () => {
    test('should use custom prefix', () => {
      expect(routeIdToI18nKey(ROUTES.DASHBOARD, 'pages.')).toBe(
        'pages.dashboard'
      )
    })

    test('should handle empty prefix', () => {
      expect(routeIdToI18nKey(ROUTES.DASHBOARD, '')).toBe('dashboard')
    })

    test('should handle prefix without trailing dot', () => {
      expect(routeIdToI18nKey(ROUTES.DASHBOARD, 'nav')).toBe('navdashboard')
    })
  })

  describe('complex scenarios', () => {
    test('should handle complex path with all transformations', () => {
      expect(
        routeIdToI18nKey('/user-management/$userId/claim-details/$claimId/')
      ).toBe('routes.userManagement.userId.claimDetails.claimId')
    })

    test('should handle path with numbers', () => {
      expect(routeIdToI18nKey('/api/v1/users')).toBe('routes.api.v1.users')
    })

    test('should handle path with special characters (after dollar removal)', () => {
      expect(routeIdToI18nKey('/dashboard/tools-overview')).toBe(
        'routes.dashboard.toolsOverview'
      )
    })

    test('should handle single character segments', () => {
      expect(routeIdToI18nKey('/a/b/c')).toBe('routes.a.b.c')
    })

    test('should handle mixed case segments', () => {
      expect(routeIdToI18nKey('/Dashboard/UserManagement')).toBe(
        'routes.Dashboard.UserManagement'
      )
    })
  })

  describe('edge cases', () => {
    test('should handle path with only slashes and dollar signs', () => {
      // Note: After removing dollar signs and converting slashes to dots, empty segments create extra dots
      expect(routeIdToI18nKey('/$/$/')).toBe('routes..')
    })

    test('should handle path with consecutive slashes', () => {
      expect(routeIdToI18nKey('/dashboard//tools//overview')).toBe(
        'routes.dashboard..tools..overview'
      )
    })

    test('should handle very long path', () => {
      const longPath = '/a/b/c/d/e/f/g/h/i/j/k/l/m/n/o/p/q/r/s/t/u/v/w/x/y/z'
      expect(routeIdToI18nKey(longPath)).toBe(
        'routes.a.b.c.d.e.f.g.h.i.j.k.l.m.n.o.p.q.r.s.t.u.v.w.x.y.z'
      )
    })

    test('should handle path with unicode characters', () => {
      expect(routeIdToI18nKey('/café/naïve')).toBe('routes.café.naïve')
    })
  })

  describe('real-world examples', () => {
    test('should handle typical dashboard routes', () => {
      expect(routeIdToI18nKey(ROUTES.DASHBOARD)).toBe('routes.dashboard')
      expect(routeIdToI18nKey('/dashboard/overview')).toBe(
        'routes.dashboard.overview'
      )
      expect(routeIdToI18nKey('/dashboard/analytics')).toBe(
        'routes.dashboard.analytics'
      )
    })

    test('should handle user management routes', () => {
      expect(routeIdToI18nKey('/users')).toBe('routes.users')
      expect(routeIdToI18nKey('/users/$id')).toBe('routes.users.id')
      expect(routeIdToI18nKey('/users/$id/edit')).toBe('routes.users.id.edit')
    })

    test('should handle claims routes', () => {
      expect(routeIdToI18nKey('/claims')).toBe('routes.claims')
      expect(routeIdToI18nKey('/claims/$claimId')).toBe('routes.claims.claimId')
      expect(routeIdToI18nKey('/claims/$claimId/details')).toBe(
        'routes.claims.claimId.details'
      )
    })

    test('should handle admin routes', () => {
      expect(routeIdToI18nKey('/admin/user-management')).toBe(
        'routes.admin.userManagement'
      )
      expect(routeIdToI18nKey('/admin/organization-settings')).toBe(
        'routes.admin.organizationSettings'
      )
    })

    test('should handle API routes', () => {
      expect(routeIdToI18nKey('/api/v1/health-check')).toBe(
        'routes.api.v1.healthCheck'
      )
    })

    test('should handle versioned claim-flow routes naturally', () => {
      expect(routeIdToI18nKey('/claim-flow/2/claims')).toBe(
        'routes.claimFlow.2.claims'
      )
      expect(
        routeIdToI18nKey('/claim-flow/2/services/$serviceId/details')
      ).toBe('routes.claimFlow.2.services.serviceId.details')
      expect(
        routeIdToI18nKey(
          '/claim-flow/2/services/$serviceId/agents/$agentId/logs'
        )
      ).toBe('routes.claimFlow.2.services.serviceId.agents.agentId.logs')
    })
  })
})
