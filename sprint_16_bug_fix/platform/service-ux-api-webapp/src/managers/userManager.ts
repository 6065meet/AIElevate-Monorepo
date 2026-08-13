import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'
import type {
  AccountsResponse,
  UserManagementRequest,
  UserManagementResponse,
  UserPreferences
} from '../types/users'

/**
 * UserManager acts as a higher-level abstraction over UserService,
 * simplifying user data and preference operations for external consumers.
 */
export class UserManager extends BaseEnvironment {
  /**
   * Retrieve user details by email address.
   *
   * @param email - The email address of the user to lookup.
   * @param requestId - Optional request tracing ID.
   * @param userId - Optional ID of the user making the request.
   * @returns A UserResponse if found, or null otherwise.
   */
  async getUserByEmail(
    email: string,
    requestId?: string,
    userId?: string
  ): Promise<UserDomain.UserGetResponse | null> {
    return this.environment.userService.find(email, requestId, userId)
  }

  async getAllAccounts(
    requestId?: string,
    userId?: string
  ): Promise<AccountsResponse> {
    try {
      const usersData = await this.environment.dataService.getDocuments(
        this.environment.userService.INDEX_NAME,
        100,
        requestId,
        userId
      )

      const accounts = usersData.docs.map((doc: any) => {
        const { email, roles, active, authTypes, lastSignIn } = doc.user

        return {
          email,
          roles,
          active,
          authTypes,
          lastSignIn
        }
      })

      return { accounts }
    } catch (error: any) {
      this.logger.error({
        message: 'Error while getting all users',
        requestId: requestId,
        userId: userId,
        metadata: {
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      })
      throw error
    }
  }

  /**
   * Retrieve preferences for a given user.
   *
   * @param email - The email address identifying the user.
   * @param requestId - Optional request tracing ID.
   * @param userId - Optional ID of the user making the request.
   * @returns A UserPreferences object containing the user's saved preferences.
   */
  async getUserPreferences(
    email: string,
    requestId?: string,
    userId?: string
  ): Promise<UserPreferences> {
    return this.environment.userService.getUserPreferences(
      email,
      requestId,
      userId
    )
  }

  /**
   * Update the preferences for a given user.
   *
   * @param email - The user's email address.
   * @param preferences - The preferences to save.
   * @param requestId - Optional request tracing ID.
   * @param userId - Optional ID of the user making the request.
   * @returns The result of the update operation.
   */
  async updateUserPreferences(
    email: string,
    preferences: UserPreferences,
    requestId?: string,
    userId?: string
  ) {
    return this.environment.userService.updateUserPreferences(
      email,
      preferences,
      requestId,
      userId
    )
  }

  /**
   * Fetch user management configuration or data.
   *
   * @param request - The user management request configuration.
   * @returns A UserManagementResponse object.
   */
  async getUserManagement(
    request: UserManagementRequest
  ): Promise<UserManagementResponse> {
    return this.environment.userService.getUserManagement(request)
  }

  /**
   * Create or update a user's information in the datastore.
   *
   * @param email - The email address of the user.
   * @param reqBody - The user's data object from the request body.
   * @param requestId - Optional request tracing ID.
   * @param userId - Optional ID of the user making the request.
   * @returns The result of the create or update operation.
   */
  async createOrUpdateUser(
    email: string,
    reqBody: UserDomain.UserCreateRequest,
    requestId?: string,
    userId?: string
  ) {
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

    await this.environment.userService.create_update(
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

  async deleteUser(email: string, requestId?: string, userId?: string) {
    return this.environment.userService.deleteUser(email, requestId, userId)
  }
}
