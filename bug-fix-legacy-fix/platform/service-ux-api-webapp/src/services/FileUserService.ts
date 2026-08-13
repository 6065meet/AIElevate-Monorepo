import fs from 'node:fs'
import { getExceptionMessage } from '@/library-common-resources/errors/exceptions'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'

/**
 * Service for managing users stored in file system.
 * Used when bootstrap/database is not available.
 */
export class FileUserService extends BaseEnvironment {
  private readonly STORAGE_FOLDER = './sessions/onboarding-users'
  private readonly USERS_FILE = './sessions/onboarding-users/users.json'

  /**
   * Initialize storage folder
   */
  public initializeStorage(): void {
    try {
      // Create folder if it doesn't exist
      fs.mkdirSync(this.STORAGE_FOLDER, { recursive: true })
      this.logger.info(`File user storage initialized: ${this.STORAGE_FOLDER}`)

      // Verify the folder exists and is writable (only in local env)
      if (this.appConfig.nodeEnv === 'local') {
        try {
          fs.accessSync(this.STORAGE_FOLDER, fs.constants.W_OK)
          this.logger.info('File user storage folder is writable')
        } catch (error) {
          this.logger.error({
            message: 'File user storage folder is not writable:',
            error
          })
          throw error
        }
      }

      // Initialize users file if it doesn't exist
      if (!fs.existsSync(this.USERS_FILE)) {
        this._writeUsersFile([])
      }
    } catch (error) {
      this.logger.error({
        message: 'Failed to initialize file user storage',
        metadata: { error: getExceptionMessage(error) }
      })
      throw error
    }
  }

  /**
   * Get all file storage users
   */
  public getAllUsers(): UserDomain.UserCreateRequest[] {
    try {
      if (!fs.existsSync(this.USERS_FILE)) {
        return []
      }
      const data = fs.readFileSync(this.USERS_FILE, 'utf8')
      return JSON.parse(data) as UserDomain.UserCreateRequest[]
    } catch (error) {
      this.logger.error({
        message: 'Failed to read file storage users file',
        metadata: { error: getExceptionMessage(error) }
      })
      return []
    }
  }

  /**
   * Find a user by email
   */
  public findUser(email: string): UserDomain.UserCreateRequest | undefined {
    const users = this.getAllUsers()
    return users.find(
      user => user.user.email.toLowerCase() === email.toLowerCase()
    )
  }

  /**
   * Create or update a user
   */
  public createOrUpdateUser(userData: UserDomain.UserCreateRequest): void {
    try {
      const users = this.getAllUsers()
      const email = userData.user.email.toLowerCase()

      // Find existing user index
      const existingIndex = users.findIndex(
        user => user.user.email.toLowerCase() === email
      )

      if (existingIndex >= 0) {
        // Update existing user
        users[existingIndex] = userData
        this.logger.info({
          message: 'Updated file storage user',
          metadata: { email }
        })
      } else {
        // Add new user
        users.push(userData)
        this.logger.info({
          message: 'Created new file storage user',
          metadata: { email }
        })
      }

      this._writeUsersFile(users)
    } catch (error) {
      this.logger.error({
        message: 'Failed to create/update file storage user',
        metadata: {
          error: getExceptionMessage(error),
          email: userData.user.email
        }
      })
      throw error
    }
  }

  /**
   * Delete a user by email
   */
  public deleteUser(email: string): void {
    try {
      const users = this.getAllUsers()
      const filteredUsers = users.filter(
        user => user.user.email.toLowerCase() !== email.toLowerCase()
      )

      this._writeUsersFile(filteredUsers)

      this.logger.info({
        message: 'Deleted file storage user',
        metadata: { email }
      })
    } catch (error) {
      this.logger.error({
        message: 'Failed to delete file storage user',
        metadata: { error: getExceptionMessage(error), email }
      })
      throw error
    }
  }

  /**
   * Clear all file storage users
   */
  public clearAllUsers(): void {
    try {
      this._writeUsersFile([])
      this.logger.info('Cleared all file storage users')
    } catch (error) {
      this.logger.error({
        message: 'Failed to clear file storage users',
        metadata: { error: getExceptionMessage(error) }
      })
      throw error
    }
  }

  /**
   * Get all admin users from file storage
   */
  public getAdminUsers(): UserDomain.UserCreateRequest[] {
    const users = this.getAllUsers()
    return users.filter(user => user.user.roles?.includes('role_admin'))
  }

  /**
   * Write users array to file
   */
  private _writeUsersFile(users: UserDomain.UserCreateRequest[]): void {
    try {
      fs.writeFileSync(this.USERS_FILE, JSON.stringify(users, null, 2))
    } catch (error) {
      this.logger.error({
        message: 'Failed to write file storage users file',
        metadata: { error: getExceptionMessage(error) }
      })
      throw error
    }
  }
}
