import fs from 'node:fs'
import jwt from 'jsonwebtoken'
import { v4 as uuidv4 } from 'uuid'
import { getExceptionMessage } from '@/library-common-resources/errors/exceptions'
import type { Schemas } from '@/library-common-resources/schemas'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'
import type { MagicLinkToken } from '@/src/types/auth'
import {
  updateAuthTypes,
  updateLastLogin
} from '../lib/routes-helper-functions'
import { sendMagicLinkEmail, sendReconnectionEmail } from '../lib/sendGrid'

export class MagicLinkService extends BaseEnvironment {
  // Token storage paths
  private readonly TOKEN_FOLDER = './sessions/tokens'
  private readonly CODE_INDEX_FILE = './sessions/tokens/code-index.json'

  // Add rate limiting for reconnection emails
  private _isReconnectionEmailInProgress = false
  private _reconnectionEmailCooldown: number = 30 * 60 * 1000 // 30 minutes in milliseconds
  private _lastEmailSentFilePath: string = 'sessions/lastReconnectionEmailSent' // Save a file in the persistent storage

  // Static email configuration to use when ES is down (on-prem installations)
  private _staticEmailConfiguration: Schemas.AuthenticationConfiguration = {
    id: 'email',
    name: 'Email',
    description: 'Use email for Magic Link',
    active: true,
    type: 'magiclink',
    protocol: 'Ailevate',
    signup_enabled: true,
    activate_new_account: true,
    sortId: 4,
    link_expiry_time: 300,
    email_subject: 'Login to Revenue Recovery',
    default_role_id: 'role_contributor'
  }

  /**
   * Get the static email configuration for onboarding
   */
  public getStaticEmailConfiguration(): Schemas.AuthenticationConfiguration {
    return this._staticEmailConfiguration
  }

  /**
   * Initializes token storage by creating the tokens directory and cleaning up expired tokens.
   */
  public initializeTokenStorage(): void {
    try {
      // Create tokens folder if it doesn't exist
      fs.mkdirSync(this.TOKEN_FOLDER, { recursive: true })
      this.logger.info(`Created tokens folder: ${this.TOKEN_FOLDER}`)

      // Verify the folder exists and is writable (only in local env)
      if (this.appConfig.nodeEnv === 'local') {
        try {
          fs.accessSync(this.TOKEN_FOLDER, fs.constants.W_OK)
          this.logger.info('Tokens folder is writable')
        } catch (error) {
          this.logger.error({
            message: 'Tokens folder is not writable:',
            error
          })
          throw error
        }
      }

      // Initialize or rebuild code index file if it doesn't exist
      if (!fs.existsSync(this.CODE_INDEX_FILE)) {
        this.logger.warn(
          'Code index file missing - rebuilding from existing token files'
        )
        this._rebuildCodeIndex()
      }

      // Clean up expired tokens on initialization
      this._cleanupExpiredTokens()

      this.logger.info('Token storage initialized successfully')
    } catch (error) {
      this.logger.error({
        message: 'Failed to initialize token storage',
        metadata: { error: getExceptionMessage(error) }
      })
      throw error
    }
  }

  /**
   * Generates magiclink components: link, code, email expiry string and email subject
   */
  async generateMagicLink(
    email: string,
    requestId: string,
    options?: {
      expiryTimeOverride?: number
      emailSubjectOverride?: string
      useStaticEmailConfiguration?: boolean
    }
  ): Promise<{
    magicLink: string
    code: string
    emailExpire: string
    emailSubject: string
  }> {
    // Get the magic link configuration from the static configuration (if DB is down) or database
    const config = options?.useStaticEmailConfiguration
      ? this._staticEmailConfiguration
      : await this.environment.authHelperService.getConfig('email', requestId)

    // Get expiry time and subject from config
    const expiryTime =
      options?.expiryTimeOverride || config.link_expiry_time || 300 // Default to 300 seconds

    const emailSubject =
      options?.emailSubjectOverride || config.email_subject || 'Login Link'

    // Generate unique user identifier
    const jti = uuidv4()

    //jwt token params
    const jwtTokenParams = options?.useStaticEmailConfiguration
      ? { email, jti, type: 'onboarding-magic-link' }
      : { email, jti, type: 'magic-link' }

    // Create the JWT token with the latest expiry time
    const token = jwt.sign(jwtTokenParams, this.appConfig.session.secret, {
      expiresIn: expiryTime
    })

    // Create the magic link URL
    const magicLink = options?.useStaticEmailConfiguration
      ? `${this.appConfig.appBaseUrl}/onboarding/magic-link/verify?token=${token}`
      : `${this.appConfig.appBaseUrl}/auth/verify-magic-link?token=${token}`

    // generate 6-digit code
    const code = Math.floor(Math.random() * 1_000_000)
      .toString()
      .padStart(6, '0')

    const expiresAt = Date.now() + expiryTime * 1000

    // Store token using the storeToken method
    this.storeToken(jti, email, expiresAt, code)

    const hours = Math.floor(expiryTime / 3600)
    const minutes = Math.floor((expiryTime % 3600) / 60)
    const seconds = expiryTime % 60

    const emailExpiresAt: string[] = []
    if (hours > 0) emailExpiresAt.push(`${hours} hours`)
    if (minutes > 0) emailExpiresAt.push(`${minutes} minutes`)
    if (seconds > 0) emailExpiresAt.push(`${seconds} seconds`)

    const emailExpire = emailExpiresAt.join(' ')
    return { magicLink, code, emailExpire, emailSubject }
  }

  /**
   * Generate a magic link token and send it via email
   */
  public async sendMagicLink(
    email: string,
    requestId: string,
    clientIp: string
  ): Promise<{ success: boolean; message: string }> {
    //check if user exists
    const existingUser = await this.environment.userService.find(
      email,
      requestId
    )

    // Domain whitelist check
    if (
      !this.environment.accessControlService.isEmailDomainAllowed(email) &&
      !existingUser?.user.roles?.includes('role_admin')
    ) {
      this.logger.warn({
        message: 'Forbidden (email domain)',
        requestId,
        metadata: { email }
      })
      return { success: false, message: 'Forbidden (email domain)' }
    }

    // Check if the IP Address is allowed
    if (
      !this.environment.accessControlService.isIpAllowed(clientIp) &&
      !existingUser?.user.roles.includes('role_admin')
    ) {
      this.logger.warn({
        message: 'Forbidden (IP Address)',
        metadata: {
          email: email,
          roles: existingUser?.user.roles
        }
      })
      return { success: false, message: 'Forbidden (IP Address)' }
    }

    try {
      const { magicLink, code, emailExpire, emailSubject } =
        await this.generateMagicLink(email, requestId)

      // Send the email
      await sendMagicLinkEmail(
        this.environment,
        email,
        magicLink,
        emailSubject,
        code,
        emailExpire
      )

      this.logger.info({
        message: `Magic link sent to ${email}`,
        requestId
      })

      return {
        success: true,
        message: `Magic link sent to ${email}`
      }
    } catch (error) {
      this.logger.error({
        message: 'Failed to send magic link',
        requestId,
        metadata: {
          error: getExceptionMessage(error),
          email
        }
      })

      return {
        success: false,
        message: 'Failed to send magic link'
      }
    }
  }

  /**
   * Sends the platform admin a magiclink to reconnect the platform to ElasticSearch
   * if the connection as been lost on on_prem installations.
   * Rate limit every `this._reconnectionEmailCooldown`.
   */
  public async sendReconnectionEmail(options?: {
    useStaticEmailConfiguration: boolean
  }): Promise<boolean> {
    // Prevent concurrent executions
    if (this._isReconnectionEmailInProgress) {
      return false
    }

    // Check if we should send the email based on the persistent file
    if (!this._shouldSendReconnectionEmail()) {
      return false
    }

    const status = await this.environment.productSetupService.status('system')

    // Check if bootstrap is completed. If not, skip sending email.
    const bootstrapCompleted =
      await this.environment.productSetupService.isBootstrapCompleted()
    if (!bootstrapCompleted && !status.has_config) {
      return false
    }

    this._isReconnectionEmailInProgress = true

    try {
      const isOnPrem = await this.environment.productSetupService.isOnPrem()

      if (!isOnPrem) {
        return false
      }

      // get admin email from AKV
      const email =
        await this.environment.productSetupService.getAdminEmailFromAKV(
          'system'
        )

      if (!email) {
        throw new Error('No admin email configured in the product setup.')
      }

      const { magicLink } = await this.generateMagicLink(email, 'system', {
        // 2 hours expiry for reconnect links
        expiryTimeOverride: 7200,
        useStaticEmailConfiguration: options?.useStaticEmailConfiguration
      })

      await sendReconnectionEmail(this.environment, email, magicLink)

      this.logger.info({
        message: `Reconnection email sent to ${email}`
      })

      // Update the persistent timestamp file
      this._updateLastEmailSentTimestamp()

      return true
    } catch (error) {
      this.logger.error({
        message: 'Failed to send reconnection email',
        metadata: {
          error: getExceptionMessage(error)
        }
      })

      return false
    } finally {
      this._isReconnectionEmailInProgress = false
    }
  }

  /**
   * Verifies a code.
   * Returns { email, expired } if code was found.
   * Returns null if code not found.
   */
  public verifyCode(code: string): { email: string; expired: boolean } | null {
    const codeIndex = this._readCodeIndex()
    const jti = codeIndex[code]
    if (!jti) return null

    const rec = this._readTokenFile(jti)
    if (!rec) return null

    const expired = rec.expiresAt < Date.now()

    // Atomically remove token file and code index entry
    this._deleteTokenFile(jti)
    delete codeIndex[code]
    this._writeCodeIndex(codeIndex)

    return { email: rec.email, expired }
  }

  /**
   * Verify a magic link token
   */
  public verifyToken(token: string): { email: string } | null {
    try {
      const payload = jwt.verify(token, this.appConfig.session.secret) as {
        email: string
        jti: string
        type: string
      }
      if (payload.type !== 'magic-link') {
        this.logger.error({
          message: 'Invalid token type',
          metadata: { type: payload.type }
        })
        return null
      }

      const rec = this._readTokenFile(payload.jti)
      if (!rec) {
        this.logger.warn({
          message: 'Magic link already used or expired',
          metadata: { jti: payload.jti }
        })
        return null
      }

      // Atomically remove token file and code index entry
      this._deleteTokenFile(payload.jti)
      if (rec.code) {
        const codeIndex = this._readCodeIndex()
        delete codeIndex[rec.code]
        this._writeCodeIndex(codeIndex)
      }

      return { email: payload.email }
    } catch (err: any) {
      const errorMessage = getExceptionMessage(err)
      this.logger.error({
        message: 'Failed to verify magic link token',
        metadata: { error: errorMessage }
      })
      return null
    }
  }

  /**
   * Store token in the service store
   */
  public storeToken(
    jti: string,
    email: string,
    expiresAt: number,
    code?: string
  ): void {
    const token: MagicLinkToken = {
      email,
      code: code ?? '',
      expiresAt
    }

    // Write token to disk
    this._writeTokenFile(jti, token)

    // Update code index
    if (token.code) {
      const codeIndex = this._readCodeIndex()
      codeIndex[token.code] = jti
      this._writeCodeIndex(codeIndex)
    }
  }

  /**
   * Get token from the service store
   */
  public getToken(jti: string): MagicLinkToken | undefined {
    return this._readTokenFile(jti)
  }

  /**
   * Delete token from the service store
   */
  public deleteToken(jti: string): void {
    const rec = this._readTokenFile(jti)
    if (rec) {
      // Delete token file
      this._deleteTokenFile(jti)

      // Update code index
      if (rec.code) {
        const codeIndex = this._readCodeIndex()
        delete codeIndex[rec.code]
        this._writeCodeIndex(codeIndex)
      }
    }
  }

  /**
   * Create a user object from email
   * Checks if user exists in database, creates if not
   */
  public async createUserFromEmail(
    rawEmail: string,
    requestId = 'unknown'
  ): Promise<
    | {
        status: 'success'
        email: string
      }
    | { status: 'failure'; error: string }
  > {
    const email = rawEmail.toLowerCase().trim()
    try {
      // Check if user exists
      const existingUser = await this.environment.userService.find(
        email,
        requestId
      )

      if (existingUser) {
        this.logger.info({
          message: `User already exists for email: ${email}`,
          requestId
        })

        // Check if existing user has no_access role
        const userRoles = existingUser.user?.roles || []
        if (userRoles.includes('role_no_access')) {
          this.logger.warn({
            message: `User ${email} has role_no_access - access denied`,
            requestId,
            metadata: { userRoles }
          })
          throw new Error('access_denied')
        }

        // Check if existing user is inactive
        if (existingUser.user.active === false) {
          this.logger.info({
            message:
              'Account activation is currently disabled. Please contact your administrator.',
            requestId,
            metadata: { email, isExistingUser: true }
          })
          throw new Error('account_activation_disabled')
        }

        // Update user last login time and auth types
        await updateLastLogin(this.environment, email, {
          requestId,
          authMethod: 'MAGICLINK'
        })
        await updateAuthTypes(this.environment, 'MAGICLINK', email)

        // Return simplified user object for session
        return {
          status: 'success',
          email: email
        }
      }

      // User doesn't exist
      let active_status = true

      //check if signup is allowed
      const isSignupAllowed =
        await this.environment.authHelperService.isSignupAllowed(
          'email',
          requestId
        )

      if (!isSignupAllowed) {
        this.logger.warn({
          message: `Signup not allowed for email auth but new user attempted to sign in: ${email}`,
          requestId
        })
        throw new Error('email_signup_disabled')
      }

      // check if active is allowed
      const isActivateNewAllowed =
        await this.environment.authHelperService.isActivateNewAllowed(
          'email',
          email,
          requestId
        )

      if (!isActivateNewAllowed) {
        active_status = false
      }

      // Get magic link config for default role
      const config = await this.environment.authHelperService.getConfig(
        'email',
        requestId
      )
      const defaultRoleId = config.default_role_id || 'role_contributor'

      // Check if new user would be assigned no_access role
      if (defaultRoleId === 'role_no_access') {
        this.logger.warn({
          message: `New user ${email} would be assigned role_no_access - access denied`,
          requestId,
          metadata: { defaultRoleId }
        })
        throw new Error('access_denied')
      }

      // Create new user
      const userName = email.split('@')[0] // Use part before @ as name
      const userData = {
        user: {
          email: email,
          name: userName,
          active: active_status,
          createdAt: new Date().toISOString(),
          lastSignIn: new Date().toISOString(),
          authTypes: ['MAGICLINK'],
          roles: [defaultRoleId],
          groups: []
        }
      } satisfies UserDomain.UserCreateRequest

      // Save the user
      await this.environment.userService.createOrUpdate(userData, requestId)

      this.logger.info({
        message: `Created new user for email: ${email}`,
        requestId,
        metadata: {
          userName,
          defaultRole: defaultRoleId
        }
      })

      // Check if new user activation is disabled (after saving the user)
      if (active_status === false) {
        this.logger.info({
          message:
            'Account activation is currently disabled. Please contact your administrator.',
          requestId,
          metadata: { email, isExistingUser: false }
        })
        throw new Error('account_activation_disabled')
      }

      // Return simplified user object for session
      return { status: 'success', email: email }
    } catch (error: any) {
      this.logger.error({
        message: 'Failed to create/get user',
        requestId,
        metadata: {
          email,
          error: getExceptionMessage(error)
        }
      })
      return {
        status: 'failure',
        error: getExceptionMessage(error)
      }
    }
  }

  /**
   * Deletes the last email sent timestamp file if it exists
   * and resets the reconnection progress flag
   */
  public deleteLastEmailSentFile(): void {
    try {
      if (fs.existsSync(this._lastEmailSentFilePath)) {
        fs.unlinkSync(this._lastEmailSentFilePath)
        this.logger.info({
          message: 'Last email sent timestamp file deleted successfully',
          metadata: { filePath: this._lastEmailSentFilePath }
        })
      }

      // Reset the in-progress flag
      this._isReconnectionEmailInProgress = false
    } catch (error) {
      this.logger.error({
        message: 'Failed to delete last email sent file',
        metadata: {
          error: getExceptionMessage(error),
          filePath: this._lastEmailSentFilePath
        }
      })
    }
  }

  /**
   * PRIVATE
   */

  /**
   * Reads the code index from disk
   */
  private _readCodeIndex(): Record<string, string> {
    try {
      if (!fs.existsSync(this.CODE_INDEX_FILE)) {
        this.logger.warn(
          'Code index file missing during read - rebuilding from token files'
        )
        this._rebuildCodeIndex()
        // Read again after rebuild
        const data = fs.readFileSync(this.CODE_INDEX_FILE, 'utf8')
        return JSON.parse(data)
      }
      const data = fs.readFileSync(this.CODE_INDEX_FILE, 'utf8')
      return JSON.parse(data)
    } catch (error) {
      this.logger.error({
        message: 'Failed to read code index',
        metadata: { error: getExceptionMessage(error) }
      })

      // If parsing failed, try to rebuild
      if (error instanceof SyntaxError) {
        this.logger.warn('Code index corrupted - attempting to rebuild')
        try {
          this._rebuildCodeIndex()
          const data = fs.readFileSync(this.CODE_INDEX_FILE, 'utf8')
          return JSON.parse(data)
        } catch (error) {
          this.logger.error({
            message: 'Failed to rebuild corrupted code index',
            metadata: { error: getExceptionMessage(error) }
          })
          throw error
        }
      }

      throw error
    }
  }

  /**
   * Writes the code index to disk
   */
  private _writeCodeIndex(index: Record<string, string>): void {
    try {
      fs.writeFileSync(this.CODE_INDEX_FILE, JSON.stringify(index, null, 2))
    } catch (error) {
      this.logger.error({
        message: 'Failed to write code index',
        metadata: { error: getExceptionMessage(error) }
      })
      throw error
    }
  }

  /**
   * Rebuilds the code index from existing token files on disk.
   * Used for recovery when the code-index.json file is missing or corrupted.
   */
  private _rebuildCodeIndex(): void {
    try {
      if (!fs.existsSync(this.TOKEN_FOLDER)) {
        this.logger.warn(
          'Token folder does not exist, creating empty code index'
        )
        this._writeCodeIndex({})
        return
      }

      const files = fs.readdirSync(this.TOKEN_FOLDER)
      const tokenFiles = files.filter(
        file => file.endsWith('.json') && file !== 'code-index.json'
      )

      const newIndex: Record<string, string> = {}
      let rebuiltCount = 0

      for (const file of tokenFiles) {
        const jti = file.replace('.json', '')
        const token = this._readTokenFile(jti)

        if (token?.code) {
          newIndex[token.code] = jti
          rebuiltCount++
        }
      }

      this._writeCodeIndex(newIndex)

      this.logger.info({
        message: `Rebuilt code index from ${rebuiltCount} token file(s)`
      })
    } catch (error) {
      this.logger.error({
        message: 'Failed to rebuild code index',
        metadata: { error: getExceptionMessage(error) }
      })
      throw error
    }
  }

  /**
   * Reads a token file from disk
   */
  private _readTokenFile(jti: string): MagicLinkToken | undefined {
    try {
      const filePath = `${this.TOKEN_FOLDER}/${jti}.json`
      if (!fs.existsSync(filePath)) {
        return undefined
      }
      const data = fs.readFileSync(filePath, 'utf8')
      return JSON.parse(data) as MagicLinkToken
    } catch (error) {
      this.logger.error({
        message: 'Failed to read token file',
        metadata: { error: getExceptionMessage(error), jti }
      })
      throw error
    }
  }

  /**
   * Writes a token file to disk
   */
  private _writeTokenFile(jti: string, token: MagicLinkToken): void {
    try {
      const filePath = `${this.TOKEN_FOLDER}/${jti}.json`
      fs.writeFileSync(filePath, JSON.stringify(token, null, 2))
    } catch (error) {
      this.logger.error({
        message: 'Failed to write token file',
        metadata: { error: getExceptionMessage(error), jti }
      })
      throw error
    }
  }

  /**
   * Deletes a token file from disk
   */
  private _deleteTokenFile(jti: string): void {
    try {
      const filePath = `${this.TOKEN_FOLDER}/${jti}.json`
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath)
      }
    } catch (error) {
      this.logger.error({
        message: 'Failed to delete token file',
        metadata: { error: getExceptionMessage(error), jti }
      })
      throw error
    }
  }

  /**
   * Cleans up expired tokens from disk
   */
  private _cleanupExpiredTokens(): void {
    try {
      if (!fs.existsSync(this.TOKEN_FOLDER)) {
        return
      }

      const files = fs.readdirSync(this.TOKEN_FOLDER)
      const tokenFiles = files.filter(
        file => file.endsWith('.json') && file !== 'code-index.json'
      )

      const now = Date.now()
      let cleanedCount = 0
      const codeIndex = this._readCodeIndex()
      let codeIndexModified = false

      for (const file of tokenFiles) {
        const jti = file.replace('.json', '')
        const token = this._readTokenFile(jti)

        if (token && token.expiresAt < now) {
          this._deleteTokenFile(jti)

          // Remove from code index
          if (token.code && codeIndex[token.code]) {
            delete codeIndex[token.code]
            codeIndexModified = true
          }

          cleanedCount++
        }
      }

      // Update code index if modified
      if (codeIndexModified) {
        this._writeCodeIndex(codeIndex)
      }

      if (cleanedCount > 0) {
        this.logger.info({
          message: `Cleaned up ${cleanedCount} expired token(s)`
        })
      }
    } catch (error) {
      this.logger.error({
        message: 'Failed to cleanup expired tokens',
        metadata: { error: getExceptionMessage(error) }
      })
      // Don't throw - cleanup failure shouldn't prevent service from working
    }
  }

  /**
   * Check if the last email was sent within the cooldown period by reading from a persistent file
   */
  private _shouldSendReconnectionEmail(): boolean {
    try {
      if (fs.existsSync(this._lastEmailSentFilePath)) {
        const lastSentTimestamp = parseInt(
          fs.readFileSync(this._lastEmailSentFilePath, 'utf8').trim(),
          10
        )
        const now = Date.now()
        return now - lastSentTimestamp > this._reconnectionEmailCooldown
      }
      return true // File doesn't exist, so we can send the email
    } catch (error) {
      this.logger.warn({
        message:
          'Failed to read last email sent file, allowing email to be sent',
        metadata: { error: getExceptionMessage(error) }
      })
      return true // If we can't read the file, allow the email to be sent
    }
  }

  /**
   * Update the last email sent timestamp in the persistent file
   */
  private _updateLastEmailSentTimestamp(): void {
    try {
      const now = Date.now()
      fs.writeFileSync(this._lastEmailSentFilePath, now.toString())
    } catch (error) {
      this.logger.error({
        message: 'Failed to update last email sent file',
        metadata: { error: getExceptionMessage(error) }
      })
    }
  }
}
