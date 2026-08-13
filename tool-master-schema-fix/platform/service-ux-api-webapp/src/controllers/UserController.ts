import { NotFoundError } from '@/library-common-resources/errors/exceptions'
import { UserDomain } from '@/library-common-resources/validators/domains/User'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'

export class UserController extends BaseEnvironment {
  /**
   * Retrieve users with ListParams pagination, filters, sorting, and distinct data.
   */
  async getUsers(
    params: UserDomain.UserGetOffsetParams | UserDomain.UserGetCursorParams,
    userContext: UserDomain.UserContext
  ): Promise<UserDomain.UserGetListParamsResponse> {
    const results =
      await this.environment.dataService.searchDocumentsByListParams(
        this.environment.userService.INDEX_NAME,
        params,
        userContext
      )

    const users =
      results.parseHitsWithMetadata<UserDomain.UserGetListParamsResponse>(
        UserDomain.validators.UserGetListParamsDataSchema
      )

    return users
  }

  /**
   * Create or update a user.
   */
  async createOrUpdateUser(
    email: string,
    reqBody: UserDomain.UserCreateRequest,
    requestId?: string,
    userId?: string
  ): Promise<UserDomain.UserSuccessResponse> {
    const currentUser = await this.environment.userService.find(
      email,
      requestId,
      userId
    )

    const newUserCreatedAt = new Date().toISOString()

    const userData = {
      user: {
        email: email.toLowerCase(),
        name:
          reqBody.user.name || currentUser?.user.name || email.split('@')[0],
        active: reqBody.user.active ?? currentUser?.user.active ?? false,
        roles: reqBody.user.roles || currentUser?.user.roles || [],
        groups: reqBody.user.groups || currentUser?.user.groups || [],
        createdAt: currentUser ? currentUser.user.createdAt : newUserCreatedAt
      }
    }

    await this.environment.userService.createOrUpdate(
      userData,
      requestId,
      userId
    )

    // If an existing admin's role was changed away from role_admin, remove them
    // from any organization's administrators array in ES so the stored data stays
    // in sync and health checks reflect reality immediately.
    const wasAdmin = currentUser?.user.roles?.includes('role_admin') ?? false
    const isStillAdmin = userData.user.roles.includes('role_admin')
    if (wasAdmin && !isStillAdmin) {
      void this.environment.organizationsController.removeNonAdminFromOrganizations(
        userData.user.email,
        requestId,
        userId
      )
    }

    let successMessage: UserDomain.UserSuccessResponse = {
      success: true,
      message: 'User updated successfully'
    }

    if (!currentUser) {
      successMessage = {
        success: true,
        message: 'User created successfully',
        createdAt: newUserCreatedAt
      }
    }

    return successMessage
  }

  /**
   * Delete a user by email.
   */
  async deleteUserByEmail(
    email: string,
    requestId?: string,
    userId?: string
  ): Promise<UserDomain.UserSuccessResponse> {
    const normalizedEmail = email.toLowerCase()

    // Fetch current roles before deleting so we know if this user was an admin.
    const currentUser = await this.environment.userService.find(
      normalizedEmail,
      requestId,
      userId
    )

    await this.environment.userService.deleteUser(
      normalizedEmail,
      requestId,
      userId
    )

    // If the deleted user was an admin, remove them from any org administrators
    // arrays so those records reflect reality immediately.
    if (currentUser?.user.roles?.includes('role_admin')) {
      void this.environment.organizationsController.removeNonAdminFromOrganizations(
        normalizedEmail,
        requestId,
        userId
      )
    }

    return { success: true, message: 'User deleted successfully' }
  }

  /**
   * Get a user by email.
   */
  async getUserByEmail(
    email: string,
    requestId?: string,
    userId?: string
  ): Promise<UserDomain.UserGetResponse> {
    const user = await this.environment.userService.find(
      email,
      requestId,
      userId
    )

    if (!user) {
      throw new NotFoundError('User not found')
    }

    return user
  }
}
