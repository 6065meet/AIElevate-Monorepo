import { UserDomain } from '@/library-common-resources/validators/domains/User'

/**
 * Centralized user role constants derived from the library schema
 *
 * This provides type-safe access to user role values while maintaining
 * a single source of truth from the common library schema.
 *
 * Usage:
 * - Import USER_ROLES for accessing individual role constants
 * - Import getRolesWithDisplayNames() for UI components that need role lists
 * - Use UserDomain.UserRoleEnum for TypeScript types
 */

/**
 * Array of all available roles (derived from schema)
 * Internal use only - external consumers should use getRolesWithDisplayNames() or other helper functions
 */
const ALL_USER_ROLES = UserDomain.validators.UserRoleEnumSchema
  .options as readonly UserDomain.UserRoleEnum[]

/**
 * Individual role constants for type-safe access (completely derived from schema)
 * This dynamically creates constants based on what's in the centralized schema
 */
const createUserRoleConstants = () => {
  const constants: Record<string, UserDomain.UserRoleEnum> = {}

  ALL_USER_ROLES.forEach(role => {
    // Convert role_admin -> ADMIN, role_contributor -> CONTRIBUTOR, etc.
    const key = role.replace('role_', '').toUpperCase()
    constants[key] = role
  })

  return constants as {
    [K in string]: UserDomain.UserRoleEnum
  }
}

export const USER_ROLES = createUserRoleConstants()

/**
 * Helper function to check if a value is a valid user role
 */
export function isValidUserRole(
  value: unknown
): value is UserDomain.UserRoleEnum {
  return UserDomain.validators.UserRoleEnumSchema.safeParse(value).success
}

/**
 * Helper function to get the default role (first role that contains 'viewer', fallback to first role)
 */
export function getDefaultUserRole(): UserDomain.UserRoleEnum {
  return (
    ALL_USER_ROLES.find(role => role.includes('viewer')) ?? ALL_USER_ROLES[0]
  )
}

/**
 * Helper function to get the display name for a role using translations
 * @param roleId - The role ID to get the display name for
 * @param t - The translation function
 * @returns The translated display name for the role
 */
export function getRoleDisplayName(
  roleId: UserDomain.UserRoleEnum,
  t: (key: string) => string
): string {
  return t(`userRoles.${roleId}`)
}

/**
 * Helper function to get the description for a role using translations
 * @param roleId - The role ID to get the description for
 * @param t - The translation function
 * @returns The translated description for the role
 */
export function getRoleDescription(
  roleId: UserDomain.UserRoleEnum,
  t: (key: string) => string
): string {
  return t(`userRoleDescriptions.${roleId}`)
}

/**
 * Helper function to get role objects with display names and descriptions for dropdowns/selects
 * @param t - The translation function
 * @returns Array of role objects with id, name, and description properties
 */
export function getRolesWithDisplayNames(
  t: (key: string) => string
): Array<{ id: UserDomain.UserRoleEnum; name: string; description: string }> {
  return ALL_USER_ROLES.map(roleId => ({
    id: roleId,
    name: getRoleDisplayName(roleId, t),
    description: getRoleDescription(roleId, t)
  }))
}
