import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'
import { validateEmail } from '../lib/emailValidation'
import type {
  UserManagementRequest,
  UserManagementResponse,
  UserPreferences
} from '../types/users'

/**
 * UserService provides methods for interacting with user data,
 * including lookup, creation, update, and preference management.
 */
export class UserService extends BaseEnvironment {
  INDEX_NAME = 'users'

  /**
   * Retrieve a user document by ID (email).
   *
   * @param id - The user's email or unique identifier.
   * @param requestID - Optional request tracing ID.
   * @param userID - Optional ID of the user making the request.
   * @returns A UserResponse if found, or null otherwise.
   */
  async find(
    id: string,
    requestID?: string,
    userID?: string
  ): Promise<UserDomain.UserGetResponse | null> {
    const lower_email = id.toLowerCase()
    try {
      const res = await this.environment.dataService.getDocument(
        this.INDEX_NAME,
        lower_email
      )
      if (res?.properties) {
        const p = res.properties
        return {
          user: {
            name: p.user.name,
            email: p.user.email,
            active: p.user.active,
            roles: p.user.roles,
            groups: p.user.groups,
            createdAt: p.user.createdAt,
            lastSignIn: p.user.lastSignIn,
            authTypes: p.user.authTypes
          }
        } satisfies UserDomain.UserGetResponse
      }
      // NOT REACHED    Currently dataservice throws an error if a response is not ok.   Maybe
      //                this will change.
      this.logger.warn({
        message: `Unable to retrieve user data given id=${id}`,
        requestID: requestID,
        userID,
        metadata: {
          id,
          warning: `No such user record id=${id}`
        }
      })
      return null
    } catch (error: unknown) {
      const err = error as Error
      // see if its 404 not found and log a warning instead if so
      const regEx: RegExp = /status\s+code\s+(\d{3})/
      this.logger.info(err.message)
      const match: RegExpMatchArray | null = err.message.match(regEx)
      let statusCode = ''
      if (match) {
        statusCode = match[1]
      }

      if (statusCode === '404') {
        this.logger.warn({
          message: `Unable to retrieve user data given id=${id}`,
          requestID: requestID,
          userID,
          metadata: {
            id,
            warning: `No such user record id=${id}`
          }
        })
        return null
      }
      this.logger.error({
        message: 'DataService error while getting user data',
        requestID: requestID,
        userID,
        metadata: {
          id,
          error: err.message
        }
      })
      throw error
    }
  }

  /**
   * Placeholder method for user management data.
   *
   * @param request - The UserManagementRequest object.
   * @returns A temporary UserManagementResponse.
   */
  async getUserManagement(
    request: UserManagementRequest
  ): Promise<UserManagementResponse> {
    // TODO: Temporary User Management method
    // for development of searchable configuration endpoint
    return { UserManagement: [{ name: 'TEMP', id: 'Temp_UM' }] }
  }

  /**
   * Update user preferences in the remote datastore.
   *
   * @param email - The email address identifying the user.
   * @param preferences - The preferences to update.
   * @param requestId - Optional request tracing ID.
   * @param userId - Optional ID of the user making the request.
   * @returns The updated preferences from the server response.
   */
  async updateUserPreferences(
    email: string,
    preferences: UserPreferences,
    requestId?: string,
    userId?: string
  ): Promise<any> {
    const url = `${this.appConfig.apiGatewayUrl}/data/api/indices/user_preferences/docs/${encodeURIComponent(email)}`

    try {
      const response = await this.environment.fetchClient.put(
        url,
        preferences,
        {
          headers: {
            'Content-Type': 'application/json'
          }
        }
      )

      return response.data
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error ? error.message : String(error)

      this.logger.error({
        message: 'Gateway call failed while updating user preferences',
        requestId: requestId || 'unknown',
        userId,
        metadata: {
          email,
          url,
          error: errorMessage
        }
      })

      throw new Error(
        `Failed to update preferences for ${email}: ${errorMessage}`
      )
    }
  }

  /**
   * Fetch user preferences from the remote datastore.
   *
   * @param email - The email address identifying the user.
   * @param requestId - Optional request tracing ID.
   * @param userId - Optional ID of the user making the request.
   * @returns The user's preferences.
   */
  async getUserPreferences(
    email: string,
    requestId?: string,
    userId?: string
  ): Promise<UserPreferences> {
    const url = `${this.appConfig.apiGatewayUrl}/data/api/indices/user_preferences/docs/${encodeURIComponent(email)}`

    try {
      const response = await this.environment.fetchClient.get(url, {
        headers: {
          Accept: 'application/json'
        }
      })

      return response.data as UserPreferences
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error ? error.message : String(error)

      this.logger.error({
        message: 'Gateway call failed while fetching user preferences',
        requestId: requestId || 'unknown',
        userId,
        metadata: {
          email,
          url,
          error: errorMessage
        }
      })

      throw new Error(
        `Failed to fetch preferences for ${email}: ${errorMessage}`
      )
    }
  }

  /**
   * Create or update a user document in the users index.
   *
   * @param userData - The user data object. Must contain at least an `email` field.
   * @param requestId - Optional request tracing ID.
   * @param userId - Optional ID of the user making the request.
   * @returns The result of the document creation/update operation.
   * @throws Error if the email is invalid or the update fails.
   */
  async create_update(
    userData: UserDomain.UserCreateRequest,
    requestId?: string,
    userId?: string
  ): Promise<any> {
    // derive document ID (we'll use email as the unique key)
    const rawEmail = userData?.user.email
    const docId = typeof rawEmail === 'string' ? rawEmail.toLowerCase() : ''
    if (!validateEmail(docId)) {
      this.logger.warn({
        message: 'Invalid email or missing email parameter.',
        requestId,
        userId,
        metadata: {
          docId
        }
      })
      throw new Error('Invalid email address provided.')
    }

    try {
      // call DataService to PUT the document
      const result = await this.environment.dataService.create_update_Document(
        this.INDEX_NAME,
        docId,
        userData,
        requestId,
        userId
      )
      return result
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error ? error.message : String(error)
      this.logger.error({
        message: 'DataService error while creating/updating user',
        requestID: requestId || 'unknown',
        userID: userId || 'unknown',
        metadata: {
          docId,
          error: errorMessage
        }
      })
      throw error
    }
  }

  async deleteUser(
    email: string,
    requestId?: string,
    userId?: string
  ): Promise<any> {
    if (!validateEmail(email)) {
      this.logger.warn({
        message: 'Invalid email or missing email parameter.',
        requestId,
        userId,
        metadata: {
          email
        }
      })
      throw new Error('Invalid email address provided.')
    }

    try {
      const result = await this.environment.dataService.deleteDocument(
        this.INDEX_NAME,
        email,
        requestId,
        userId
      )
      return result
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error ? error.message : String(error)
      this.logger.error({
        message: 'DataService error while deleting user',
        requestID: requestId,
        userID: userId,
        metadata: {
          email,
          error: errorMessage
        }
      })
      throw error
    }
  }
}
