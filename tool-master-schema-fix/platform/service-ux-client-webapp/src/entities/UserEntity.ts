import type { Nullish } from '@/library-common-resources/types/helpers'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'

export class UserEntity {
  private data: UserDomain.UserAccount

  constructor(data: UserDomain.UserAccount) {
    this.data = UserEntity.normalizeAccount(data)
  }

  get name(): string {
    return this.data.name
  }

  get email(): string {
    return this.data.email
  }

  get roles(): UserDomain.UserRoleEnum[] {
    return this.data.roles
  }

  get active(): boolean {
    return this.data.active
  }

  get authTypes(): UserDomain.UserAccount['authTypes'] {
    return this.data.authTypes
  }

  get lastSignIn(): UserDomain.UserAccount['lastSignIn'] {
    return this.data.lastSignIn
  }

  get lastSignInDate(): Date | undefined {
    return this.lastSignIn ? new Date(this.lastSignIn) : undefined
  }

  toAccount(): UserDomain.UserAccount {
    return {
      name: this.name,
      email: this.email,
      roles: this.roles,
      active: this.active,
      authTypes: this.authTypes,
      lastSignIn: this.lastSignIn
    }
  }

  static fromUser(user: UserDomain.UserGetResponse['user']): UserEntity {
    return new UserEntity({
      name: user.name || 'Unknown user',
      email: user.email,
      roles: user.roles,
      active: user.active,
      authTypes: user.authTypes,
      lastSignIn: user.lastSignIn
    })
  }

  static fromAccount(account: UserDomain.UserAccount): UserEntity {
    return new UserEntity(account)
  }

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

  private static normalizeAccount(
    account: UserDomain.UserAccount
  ): UserDomain.UserAccount {
    return {
      name: account.name || 'Unknown user',
      email: account.email,
      roles: account.roles,
      active: account.active,
      authTypes: account.authTypes,
      lastSignIn: account.lastSignIn
    }
  }
}
