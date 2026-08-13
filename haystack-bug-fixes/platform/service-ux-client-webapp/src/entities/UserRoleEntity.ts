import { UserDomain } from '@/library-common-resources/validators/domains/User'
import { getDefaultUserRole } from '@/src/constants/UserRoles'

// biome-ignore lint/complexity/noStaticOnlyClass: Remove this when we have more than just static methods
export class UserRoleEntity {
  /**
   * STATIC
   */

  /**
   * Confirm the value is a valid UserRole, otherwise return the default role.
   */
  static ensureUserRole(value: unknown): UserDomain.UserRoleEnum {
    const result = UserDomain.validators.UserRoleEnumSchema.safeParse(value)
    return result.success ? result.data : getDefaultUserRole()
  }
}
