import { NotFoundError } from '@/library-common-resources/errors/exceptions'
import { UserDomain } from '@/library-common-resources/validators/domains/User'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'

export class UserController extends BaseEnvironment {
  /**
   * Retrieve users with offset pagination.
   * Will replace getAllAccounts in the future.
   */
  async getUsers(
    params: UserDomain.UserGetOffsetParams | UserDomain.UserGetCursorParams,
    userContext: UserDomain.UserContext
  ): Promise<UserDomain.UserGetListParamsResponse> {
    const results =
      await this.environment.dataService.searchDocumentsByListParams(
        this.environment.userService.INDEX_NAME,
        params,
        userContext.requestId,
        userContext.userId
      )

    const users =
      results.parseHitsWithMetadata<UserDomain.UserGetListParamsResponse>(
        UserDomain.validators.UserGetListParamsDataSchema
      )

    return users
  }

  /**
   * Retrieve all user accounts.
   * @deprecated Use getUsers with pagination instead.
   */
  async getAllAccounts(
    requestId?: string,
    userId?: string
  ): Promise<UserDomain.UserAccountsGetResponse> {
    const usersData = await this.environment.dataService.getDocuments(
      this.environment.userService.INDEX_NAME,
      // Quickfix: Increase limit to fetch all users to fix QA automation tests which are creating multiple users
      // Better fix: Implement pagination.
      10000,
      requestId,
      userId
    )

    const accounts = usersData.docs.map((doc: UserDomain.UserGetResponse) => {
      const { name, email, roles, active, authTypes, lastSignIn } = doc.user

      return {
        name: name || 'Unknown user',
        email,
        roles,
        active,
        authTypes,
        lastSignIn
      }
    })

    return { accounts }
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
    await this.environment.userService.deleteUser(email, requestId, userId)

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
