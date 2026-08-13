import { ValidationError } from '@/library-common-resources/errors/exceptions'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'
import { validateEmail } from '../lib/emailValidation'

export class UserController extends BaseEnvironment {
  getUserProfile = async ({
    email,
    requestId,
    userId
  }: {
    email: string
    requestId: string
    userId?: string
  }): Promise<UserDomain.UserGetResponse | null> => {
    try {
      const userData = await this.environment.userManager.getUserByEmail(
        email,
        requestId,
        userId
      )
      return userData
    } catch (err: any) {
      this.logger.error({
        message: 'Controller error while processing GET /profile',
        requestId,
        userId,
        metadata: { email, error: err.message }
      })
      throw err
    }
  }

  getAllAccounts = async ({
    requestId,
    userId
  }: {
    requestId: string
    userId?: string
  }): Promise<UserDomain.UserAccountsGetResponse> => {
    try {
      const userData = await this.environment.userManager.getAllAccounts(
        requestId,
        userId
      )
      return userData
    } catch (err: any) {
      this.logger.error({
        message: 'Controller error while processing GET /accounts',
        requestId,
        userId
      })
      throw new Error('Could not get all users')
    }
  }

  createorUpdateUser = async ({
    email,
    reqBody,
    requestId,
    userId
  }: {
    email: string
    reqBody: UserDomain.UserCreateRequest
    requestId: string
    userId?: string
  }): Promise<UserDomain.UserSuccessResponse> => {
    try {
      const results = await this.environment.userManager.createOrUpdateUser(
        email,
        reqBody,
        requestId,
        userId
      )

      return results
    } catch (err: any) {
      this.logger.error({
        message: 'Controller error while processing user',
        requestId,
        userId,
        metadata: { success: false, error: err.message }
      })
      throw err
    }
  }

  deleteUserByEmail = async ({
    email,
    requestId,
    userId
  }: {
    email: string
    requestId: string
    userId?: string
  }): Promise<UserDomain.UserSuccessResponse | null> => {
    try {
      if (!validateEmail(email)) {
        throw new ValidationError('Invalid email or missing email parameter.')
      }
      const user = await this.environment.userManager.deleteUser(
        email,
        requestId,
        userId
      )

      if (!user) {
        return null
      }
      return { success: true, message: 'User deleted successfully' }
    } catch (err: any) {
      this.logger.error({
        message: 'Controller error while processing user',
        requestId,
        userId,
        metadata: { success: false, error: err.message }
      })
      throw err
    }
  }

  getUserByEmail = async ({
    email,
    requestId,
    userId
  }: {
    email: string
    requestId: string
    userId?: string
  }): Promise<UserDomain.UserGetResponse | null> => {
    try {
      const userData = await this.environment.userManager.getUserByEmail(
        email,
        requestId,
        userId
      )
      return userData
    } catch (err: any) {
      this.logger.error({
        message: 'Controller error while processing GET /:email',
        requestId,
        userId,
        metadata: { email, error: err.message }
      })
      throw new Error('InternalError')
    }
  }
}
