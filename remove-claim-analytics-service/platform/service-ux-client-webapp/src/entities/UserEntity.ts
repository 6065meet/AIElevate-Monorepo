import type { Nullish } from '@/library-common-resources/types/helpers'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'

// biome-ignore lint/complexity/noStaticOnlyClass: Remove this when we have more than just static methods
export class UserEntity {
  /**
   * STATIC
   */

  /**
   * Check if two UserAccount objects are equal
   */
  static areUsersEqual(
    user1: Nullish<UserDomain.UserAccount>,
    user2?: Nullish<UserDomain.UserAccount>
  ): boolean {
    if (user1 === user2) return true
    if (!user1 || !user2) return false

    const sortedRoles1 = (user1.roles || []).slice().sort()
    const sortedRoles2 = (user2.roles || []).slice().sort()

    return (
      user1.name === user2.name &&
      user1.email === user2.email &&
      JSON.stringify(sortedRoles1) === JSON.stringify(sortedRoles2)
    )
  }
}
