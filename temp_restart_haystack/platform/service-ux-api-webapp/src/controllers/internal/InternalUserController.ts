import { ensureArray } from '@/library-common-resources/utils/guards'
import type { ValidatorMiddlewareFactoryTypes } from '@/library-common-resources/utils/middlewares/ValidatorMiddlewareFactory/types'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'

export class InternalUserController extends BaseEnvironment {
  /**
   * Create an internal user.
   */
  async createUser(
    reqBody: UserDomain.InternalUserCreateRequest,
    userContext: ValidatorMiddlewareFactoryTypes.UserContext
  ): Promise<UserDomain.UserSuccessResponse> {
    const normalizedEmail = reqBody.user.email.toLowerCase()
    const defaultName = normalizedEmail.split('@')[0]

    const roles = ensureArray(reqBody.user.roles)
    if (!roles.includes('role_internal')) {
      roles.push('role_internal')
    }

    const userData = {
      user: {
        email: normalizedEmail,
        name: reqBody.user.name || defaultName,
        active: reqBody.user.active ?? true,
        roles,
        groups: reqBody.user.groups || [],
        createdAt: new Date().toISOString()
      }
    } satisfies UserDomain.UserCreateRequest

    await this.environment.userService.createOrUpdate(
      userData,
      userContext.requestId,
      userContext.userId
    )

    const successMessage: UserDomain.UserSuccessResponse = {
      success: true,
      message: 'User created successfully',
      createdAt: userData.user.createdAt
    }

    return successMessage
  }

  /**
   * Update an internal user by email.
   */
  async updateUserByEmail(
    email: string,
    reqBody: UserDomain.InternalUserUpdateRequest,
    requestId?: string,
    userId?: string
  ): Promise<UserDomain.UserSuccessResponse | null> {
    const normalizedEmail = email.toLowerCase()

    const existingUser = await this.environment.userService.find(
      normalizedEmail,
      requestId,
      userId
    )

    if (!existingUser?.user?.roles?.includes('role_internal')) {
      return null
    }

    const defaultName = normalizedEmail.split('@')[0]

    const roles = ensureArray(reqBody.user.roles)
    if (!roles.includes('role_internal')) {
      roles.push('role_internal')
    }

    const userData = {
      user: {
        email: normalizedEmail,
        name: reqBody.user.name || defaultName,
        active: reqBody.user.active ?? true,
        roles,
        groups: reqBody.user.groups || [],
        createdAt: existingUser.user.createdAt
      }
    } satisfies UserDomain.UserCreateRequest

    await this.environment.userService.createOrUpdate(
      userData,
      requestId,
      userId
    )

    return { success: true, message: 'User updated successfully' }
  }

  /**
   * Delete an internal user by email.
   */
  async deleteUserByEmail(
    email: string,
    requestId?: string,
    userId?: string
  ): Promise<UserDomain.UserSuccessResponse | null> {
    const normalizedEmail = email.toLowerCase()

    const existingUser = await this.environment.userService.find(
      normalizedEmail,
      requestId,
      userId
    )

    if (!existingUser?.user?.roles?.includes('role_internal')) {
      return null
    }

    await this.environment.userService.deleteUser(
      normalizedEmail,
      requestId,
      userId
    )

    return { success: true, message: 'User deleted successfully' }
  }

  /**
   * Get an existing internal user eligible for authentication.
   */
  async getInternalUserForAuthentication(
    email: string,
    requestId?: string,
    userId?: string
  ): Promise<UserDomain.UserGetResponse | null> {
    const normalizedEmail = email.toLowerCase()

    const existingUser = await this.environment.userService.find(
      normalizedEmail,
      requestId,
      userId
    )

    if (!existingUser?.user) {
      return null
    }

    if (!existingUser.user.active) {
      return null
    }

    if (!existingUser.user.roles?.includes('role_internal')) {
      return null
    }

    return existingUser
  }
}
