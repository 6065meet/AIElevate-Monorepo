import {
  getExceptionMessage,
  NotFoundError
} from '@/library-common-resources/errors/exceptions'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'
import { validateEmail } from '../lib/emailValidation'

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
      if (error instanceof NotFoundError) {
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
          error: getExceptionMessage(error)
        }
      })
      throw error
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
  async createOrUpdate(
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
      const result = await this.environment.dataService.createOrUpdateDocument(
        this.INDEX_NAME,
        docId,
        userData,
        requestId,
        userId
      )

      // If user is being deactivated, force logout
      if (userData.user.active === false) {
        await this.environment.authenticationService.logoutUserByEmail(docId)
      }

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

  /**
   * Delete a user document by email.
   */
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
