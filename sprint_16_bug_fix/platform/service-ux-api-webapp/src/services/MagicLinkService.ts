import jwt from 'jsonwebtoken'
import { v4 as uuidv4 } from 'uuid'
import { getExceptionMessage } from '@/library-common-resources/errors/exceptions'
import { Schemas } from '@/library-common-resources/schemas'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'
import type { MagicLinkToken } from '@/src/types/auth'
import {
  updateAuthTypes,
  updateLastLogin
} from '../lib/routes-helper-functions'
import { sendMagicLinkEmail, sendReconnectionEmail } from '../lib/sendGrid'

export class MagicLinkService extends BaseEnvironment {
  // jti → { email, code, expiresAt }
  private store = new Map<string, MagicLinkToken>()
  // code → jti
  private codeToJti = new Map<string, string>()

  // Add rate limiting for reconnection emails
  private _isReconnectionEmailInProgress = false
  private _lastReconnectionEmailSent: number = 0
  private _reconnectionEmailCooldown: number = 30 * 60 * 1000 // 30 minutes in milliseconds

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
   * Generates magiclink components: link, code, email expiry string and email subject
   */
  async generateMagicLink(
    email: string,
    requestId: string,
    options?: {
      expiryTimeOverride?: number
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

    const emailSubject = config.email_subject || 'Login Link'

    // Generate unique user identifier
    const jti = uuidv4()

    // Create the JWT token with the latest expiry time
    const token = jwt.sign(
      {
        email,
        jti,
        type: 'magic-link'
      },
      this.appConfig.session.secret,
      { expiresIn: expiryTime }
    )

    // Create the magic link URL
    const magicLink = `${this.appConfig.appBaseUrl}/auth/verify-magic-link?token=${token}`

    // generate 6-digit code
    const code = Math.floor(Math.random() * 1_000_000)
      .toString()
      .padStart(6, '0')

    const expiresAt = Date.now() + expiryTime * 1000

    // one single record keyed by jti
    this.store.set(jti, { email, code, expiresAt })
    // reverse index so we can look up jti by code
    this.codeToJti.set(code, jti)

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

    const now = Date.now()
    const shouldSend =
      now - this._lastReconnectionEmailSent > this._reconnectionEmailCooldown

    if (!shouldSend) {
      return false
    }

    this._isReconnectionEmailInProgress = true

    try {
      const isOnPrem = await this.environment.productSetupService.isOnPrem()

      if (!isOnPrem) {
        return false
      }

      // get KV config
      const getConfig =
        await this.environment.productSetupService.config('system')

      // use admin email from config
      const email = getConfig.admin_email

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

      this._lastReconnectionEmailSent = now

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
    const jti = this.codeToJti.get(code)
    if (!jti) return null

    const rec = this.store.get(jti)
    if (!rec) return null

    const expired = rec.expiresAt < Date.now()

    // atomically remove both sides
    this.store.delete(jti)
    this.codeToJti.delete(code)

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

      const rec = this.store.get(payload.jti)
      if (!rec) {
        this.logger.warn({
          message: 'Magic link already used or expired',
          metadata: { jti: payload.jti }
        })
        return null
      }

      // atomically remove both sides
      this.store.delete(payload.jti)
      this.codeToJti.delete(rec.code)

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
    this.store.set(jti, token)
    this.codeToJti.set(token.code, jti)
  }

  /**
   * Get token from the service store
   */
  public getToken(jti: string): MagicLinkToken | undefined {
    return this.store.get(jti)
  }

  /**
   * Delete token from the service store
   */
  public deleteToken(jti: string): void {
    const rec = this.store.get(jti)
    if (rec) {
      this.store.delete(jti)
      this.codeToJti.delete(rec.code)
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

        // update user last login time and auth types
        updateLastLogin(this.environment, email)
        updateAuthTypes(this.environment, 'MAGICLINK', email)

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
        this.logger.info({
          message:
            'Account activation is currently disabled. Please contact your administrator.',
          requestId
        })
      }

      // Get magic link config for default role
      const config = await this.environment.authHelperService.getConfig(
        'email',
        requestId
      )
      const defaultRoleId = config.default_role_id || 'role_contributor'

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
      await this.environment.userService.create_update(userData, requestId)

      this.logger.info({
        message: `Created new user for email: ${email}`,
        requestId,
        metadata: {
          userName,
          defaultRole: defaultRoleId
        }
      })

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
   * Return the email configuration.
   * If the ES connection has been lost, retrieve the config from a static one.
   */
  private async _getEmailConfiguration(
    requestId?: string
  ): Promise<Schemas.AuthenticationConfiguration> {
    const isOnPrem = await this.environment.productSetupService.isOnPrem()

    if (isOnPrem) {
      return this._staticEmailConfiguration
    }

    const config = await this.environment.authHelperService.getConfig(
      'email',
      requestId
    )

    const finalConfig: Schemas.AuthenticationConfiguration = {
      id: 'email',
      ...config
    }

    return Schemas.validators.authenticationConfiguration.parse(finalConfig)
  }
}
