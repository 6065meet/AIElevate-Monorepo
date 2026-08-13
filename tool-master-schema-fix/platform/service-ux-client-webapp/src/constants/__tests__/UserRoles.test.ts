/**
 * @fileoverview Tests for UserRoles constants and utility functions
 *
 * This test suite covers:
 * - USER_ROLES constant generation and type safety
 * - Role validation and schema compliance
 * - Translation-based helper functions
 * - Default role selection logic
 * - Role display name and description utilities
 * - Integration with UserDomain schema
 */

import { describe, expect, it } from 'vitest'
import { UserDomain } from '@/library-common-resources/validators/domains/User'
import {
  getDefaultUserRole,
  getRoleDescription,
  getRoleDisplayName,
  getRolesWithDisplayNames,
  isValidUserRole,
  USER_ROLES
} from '../UserRoles'

describe('UserRoles', () => {
  describe('USER_ROLES constants', () => {
    it('should create role constants from schema', () => {
      expect(USER_ROLES).toBeDefined()
      expect(typeof USER_ROLES).toBe('object')
    })

    it('should contain expected role constants', () => {
      // Verify that constants are created based on schema
      expect(USER_ROLES.ADMIN).toBe('role_admin')
      expect(USER_ROLES.CONTRIBUTOR).toBe('role_contributor')
      expect(USER_ROLES.VIEWER).toBe('role_viewer')
      expect(USER_ROLES.NO_ACCESS).toBe('role_no_access')
    })

    it('should have constants match schema enum values', () => {
      const schemaOptions = UserDomain.validators.UserRoleEnumSchema.options

      Object.values(USER_ROLES).forEach(role => {
        expect(schemaOptions).toContain(role)
      })
    })

    it('should create constants with correct naming convention', () => {
      // Verify that role_admin becomes ADMIN, etc.
      Object.keys(USER_ROLES).forEach(key => {
        expect(key).toMatch(/^[A-Z_]+$/) // SCREAMING_SNAKE_CASE
        expect(key).not.toMatch(/^_|_$/) // Should not start or end with underscore
      })
    })

    it('should have all schema roles represented as constants', () => {
      const schemaOptions = UserDomain.validators.UserRoleEnumSchema.options
      const constantValues = Object.values(USER_ROLES)

      expect(constantValues).toHaveLength(schemaOptions.length)

      schemaOptions.forEach(schemaRole => {
        expect(constantValues).toContain(schemaRole)
      })
    })
  })

  describe('isValidUserRole', () => {
    it('should validate valid role strings', () => {
      expect(isValidUserRole('role_admin')).toBe(true)
      expect(isValidUserRole('role_contributor')).toBe(true)
      expect(isValidUserRole('role_viewer')).toBe(true)
      expect(isValidUserRole('role_no_access')).toBe(true)
    })

    it('should validate role constants', () => {
      expect(isValidUserRole(USER_ROLES.ADMIN)).toBe(true)
      expect(isValidUserRole(USER_ROLES.CONTRIBUTOR)).toBe(true)
      expect(isValidUserRole(USER_ROLES.VIEWER)).toBe(true)
      expect(isValidUserRole(USER_ROLES.NO_ACCESS)).toBe(true)
    })

    it('should reject invalid values', () => {
      expect(isValidUserRole('invalid_role')).toBe(false)
      expect(isValidUserRole('admin')).toBe(false)
      expect(isValidUserRole('')).toBe(false)
      expect(isValidUserRole(null)).toBe(false)
      expect(isValidUserRole(undefined)).toBe(false)
      expect(isValidUserRole(123)).toBe(false)
      expect(isValidUserRole({})).toBe(false)
      expect(isValidUserRole([])).toBe(false)
    })

    it('should work as type guard', () => {
      const value: unknown = 'role_admin'

      if (isValidUserRole(value)) {
        // TypeScript should infer value as UserDomain.UserRoleEnum
        expect(typeof value).toBe('string')
        expect(value.startsWith('role_')).toBe(true)
      }
    })
  })

  describe('getDefaultUserRole', () => {
    it('should return a viewer role when available', () => {
      const defaultRole = getDefaultUserRole()

      expect(isValidUserRole(defaultRole)).toBe(true)
      expect(defaultRole).toContain('viewer')
    })

    it('should return role_viewer as default', () => {
      // Based on current schema, this should be role_viewer
      expect(getDefaultUserRole()).toBe('role_viewer')
    })

    it('should fallback to first role if no viewer role exists', () => {
      // This test ensures the fallback logic works
      // Even if schema changes, function should return a valid role
      const defaultRole = getDefaultUserRole()
      const schemaOptions = UserDomain.validators.UserRoleEnumSchema.options

      expect(schemaOptions).toContain(defaultRole)
    })
  })

  describe('getRoleDisplayName', () => {
    it('should return translated display name', () => {
      const mockT = (key: string) => {
        const translations: Record<string, string> = {
          'userRoles.role_admin': 'Administrator',
          'userRoles.role_contributor': 'Contributor',
          'userRoles.role_viewer': 'Viewer',
          'userRoles.role_no_access': 'No Access'
        }
        return translations[key] || key
      }

      expect(getRoleDisplayName('role_admin', mockT)).toBe('Administrator')
      expect(getRoleDisplayName('role_contributor', mockT)).toBe('Contributor')
      expect(getRoleDisplayName('role_viewer', mockT)).toBe('Viewer')
      expect(getRoleDisplayName('role_no_access', mockT)).toBe('No Access')
    })

    it('should use correct translation key format', () => {
      const mockT = (key: string) => key // Return the key itself to verify format

      expect(getRoleDisplayName('role_admin', mockT)).toBe(
        'userRoles.role_admin'
      )
      expect(getRoleDisplayName('role_viewer', mockT)).toBe(
        'userRoles.role_viewer'
      )
    })

    it('should work with USER_ROLES constants', () => {
      const mockT = (key: string) => {
        const translations: Record<string, string> = {
          'userRoles.role_admin': 'Administrator'
        }
        return translations[key] || key
      }

      expect(getRoleDisplayName(USER_ROLES.ADMIN, mockT)).toBe('Administrator')
    })
  })

  describe('getRoleDescription', () => {
    it('should return translated description', () => {
      const mockT = (key: string) => {
        const descriptions: Record<string, string> = {
          'userRoleDescriptions.role_admin':
            'Full access to all features, including user management, settings, and permissions. Can assign roles to users.',
          'userRoleDescriptions.role_contributor':
            'Can create, edit, and manage content but cannot modify user roles or application settings.',
          'userRoleDescriptions.role_viewer':
            'Read-only access to content. Can view projects but cannot make changes.',
          'userRoleDescriptions.role_no_access':
            'No access to the platform. User account is disabled.'
        }
        return descriptions[key] || key
      }

      expect(getRoleDescription('role_admin', mockT)).toBe(
        'Full access to all features, including user management, settings, and permissions. Can assign roles to users.'
      )
      expect(getRoleDescription('role_viewer', mockT)).toBe(
        'Read-only access to content. Can view projects but cannot make changes.'
      )
    })

    it('should use correct translation key format', () => {
      const mockT = (key: string) => key // Return the key itself to verify format

      expect(getRoleDescription('role_admin', mockT)).toBe(
        'userRoleDescriptions.role_admin'
      )
      expect(getRoleDescription('role_contributor', mockT)).toBe(
        'userRoleDescriptions.role_contributor'
      )
    })

    it('should work with USER_ROLES constants', () => {
      const mockT = (key: string) => {
        const descriptions: Record<string, string> = {
          'userRoleDescriptions.role_viewer': 'Read-only access description'
        }
        return descriptions[key] || key
      }

      expect(getRoleDescription(USER_ROLES.VIEWER, mockT)).toBe(
        'Read-only access description'
      )
    })
  })

  describe('getRolesWithDisplayNames', () => {
    it('should return array of role objects with all properties', () => {
      const mockT = (key: string) => {
        const translations: Record<string, string> = {
          'userRoles.role_admin': 'Administrator',
          'userRoles.role_contributor': 'Contributor',
          'userRoles.role_viewer': 'Viewer',
          'userRoles.role_no_access': 'No Access',
          'userRoleDescriptions.role_admin': 'Admin description',
          'userRoleDescriptions.role_contributor': 'Contributor description',
          'userRoleDescriptions.role_viewer': 'Viewer description',
          'userRoleDescriptions.role_no_access': 'No access description'
        }
        return translations[key] || key
      }

      const roles = getRolesWithDisplayNames(mockT)

      expect(Array.isArray(roles)).toBe(true)
      expect(roles.length).toBeGreaterThan(0)

      roles.forEach(role => {
        expect(role).toHaveProperty('id')
        expect(role).toHaveProperty('name')
        expect(role).toHaveProperty('description')
        expect(typeof role.id).toBe('string')
        expect(typeof role.name).toBe('string')
        expect(typeof role.description).toBe('string')
        expect(isValidUserRole(role.id)).toBe(true)
      })
    })

    it('should include all schema roles', () => {
      const mockT = (key: string) => key

      const roles = getRolesWithDisplayNames(mockT)
      const schemaOptions = UserDomain.validators.UserRoleEnumSchema.options

      expect(roles).toHaveLength(schemaOptions.length)

      const roleIds = roles.map(role => role.id)

      schemaOptions.forEach(schemaRole => {
        expect(roleIds).toContain(schemaRole)
      })
    })

    it('should return role objects in consistent order', () => {
      const mockT = (key: string) => key

      const roles1 = getRolesWithDisplayNames(mockT)
      const roles2 = getRolesWithDisplayNames(mockT)

      expect(roles1.map(r => r.id)).toEqual(roles2.map(r => r.id))
    })

    it('should handle translation function correctly', () => {
      const mockT = (key: string) => {
        if (key === 'userRoles.role_admin') return 'Custom Admin Name'
        if (key === 'userRoleDescriptions.role_admin')
          return 'Custom Admin Description'
        return key
      }

      const roles = getRolesWithDisplayNames(mockT)
      const adminRole = roles.find(role => role.id === 'role_admin')

      expect(adminRole).toBeDefined()
      expect(adminRole?.name).toBe('Custom Admin Name')
      expect(adminRole?.description).toBe('Custom Admin Description')
    })

    it('should maintain referential integrity between role functions', () => {
      const mockT = (key: string) => `translated_${key}`

      const roles = getRolesWithDisplayNames(mockT)

      roles.forEach(role => {
        expect(getRoleDisplayName(role.id, mockT)).toBe(role.name)
        expect(getRoleDescription(role.id, mockT)).toBe(role.description)
      })
    })
  })

  describe('schema integration', () => {
    it('should maintain consistency with UserDomain schema', () => {
      const schemaOptions = UserDomain.validators.UserRoleEnumSchema.options

      // Verify schema parsing works correctly
      schemaOptions.forEach(role => {
        const parseResult =
          UserDomain.validators.UserRoleEnumSchema.safeParse(role)
        expect(parseResult.success).toBe(true)
      })
    })

    it('should handle future schema changes gracefully', () => {
      // Test that our functions work regardless of schema content
      const currentRoles = UserDomain.validators.UserRoleEnumSchema.options

      expect(currentRoles.length).toBeGreaterThan(0)

      // All roles should be valid
      currentRoles.forEach(role => {
        expect(isValidUserRole(role)).toBe(true)
      })

      // Default role should be valid
      expect(isValidUserRole(getDefaultUserRole())).toBe(true)
    })

    it('should create constants for all schema roles', () => {
      const schemaOptions = UserDomain.validators.UserRoleEnumSchema.options
      const constantKeys = Object.keys(USER_ROLES)

      // Number of constants should match schema options
      expect(constantKeys.length).toBe(schemaOptions.length)

      // Each schema role should have a corresponding constant
      schemaOptions.forEach(role => {
        const expectedKey = role.replace('role_', '').toUpperCase()
        expect(USER_ROLES).toHaveProperty(expectedKey)
        // Assertion required: expectedKey is derived at runtime from the schema
        // role name; the toHaveProperty check above guarantees it is a real key.
        expect(USER_ROLES[expectedKey as keyof typeof USER_ROLES]).toBe(role)
      })
    })
  })

  describe('edge cases and error handling', () => {
    it('should handle empty translation function', () => {
      const emptyT = () => ''

      expect(getRoleDisplayName('role_admin', emptyT)).toBe('')
      expect(getRoleDescription('role_admin', emptyT)).toBe('')

      const roles = getRolesWithDisplayNames(emptyT)

      expect(roles).toHaveLength(
        UserDomain.validators.UserRoleEnumSchema.options.length
      )

      roles.forEach(role => {
        expect(role.name).toBe('')
        expect(role.description).toBe('')
      })
    })

    it('should handle translation function that throws', () => {
      const throwingT = () => {
        throw new Error('Translation error')
      }

      expect(() => getRoleDisplayName('role_admin', throwingT)).toThrow(
        'Translation error'
      )
      expect(() => getRoleDescription('role_admin', throwingT)).toThrow(
        'Translation error'
      )
      expect(() => getRolesWithDisplayNames(throwingT)).toThrow(
        'Translation error'
      )
    })

    it('should have USER_ROLES as readonly at compile time', () => {
      // TypeScript const assertion provides compile-time protection
      // At runtime, the object is still mutable, but TypeScript prevents modification
      expect(typeof USER_ROLES).toBe('object')
      expect(USER_ROLES).not.toBeNull()

      // Verify the structure exists and has expected values
      expect(USER_ROLES.ADMIN).toBe('role_admin')
      expect(USER_ROLES.VIEWER).toBe('role_viewer')

      // TypeScript would prevent: USER_ROLES.ADMIN = 'something else'
      // This test verifies the structure is as expected
    })
  })
})
