import type { NextFunction, Request } from 'express'
import { AkvKey } from '@/library-common-resources/constants'
import {
  CustomError,
  getExceptionMessage,
  ValidationError
} from '@/library-common-resources/errors/exceptions'
import type { LoginDomain } from '@/library-common-resources/validators/domains/Login'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'
import { normalizeClientIp } from '@/src/lib/normalizeClientIp'
import type { RequestWithAuth } from '@/src/types/auth'
import { validateEmail } from '../lib/emailValidation'

/**
 * Orchestrates auth route behaviors by delegating to auth-related services.
 */
export class AuthController extends BaseEnvironment {
  /**
   * Public API Methods
   */

  /**
   * Returns the redirect URL when the current request is already authenticated.
   */
  getOpenIdRedirectIfAuthenticated(req: Request): string | null {
    if (!req.isAuthenticated()) {
      return null
    }

    return this.appConfig.clientWebappRedirectUrl
  }

  /**
   * Starts OpenID authentication with Entra ID.
   * Attempts AKV first; falls back to the default env-config strategy if AKV
   * has no credentials (e.g. in local dev before Entra is configured).
   */
  async startOpenIdAuthentication(
    req: Request,
    next: NextFunction
  ): Promise<string | null> {
    const res = this._getResponse(req)

    await this.environment.authenticationService.registerEntraStrategyFromAKV()

    this.environment.passport.authenticate('entra', {
      failureRedirect: this.appConfig.clientWebappRedirectUrl,
      failureMessage: true,
      prompt: 'select_account'
    })(req, res, next)

    return null
  }

  /**
   * Handles the OpenID callback and returns the client redirect URL.
   */
  async handleOpenIdReturn(req: Request, next: NextFunction): Promise<string> {
    const res = this._getResponse(req)

    await this.environment.authenticationService.registerEntraStrategyFromAKV()

    try {
      return await new Promise<string>(resolve => {
        this.environment.passport.authenticate(
          'entra',
          (
            err: Error | null,
            user: Express.User | false | null,
            info?: unknown
          ) => {
            const infoMessage = this._extractAuthInfoMessage(info)

            if (/failed to redeem authorization code/i.test(infoMessage)) {
              this.environment.logger.error({
                message:
                  'OpenID callback failed to redeem authorization code. This is almost certainly related to an expired Microsoft Entra client secret.',
                metadata: {
                  infoMessage
                }
              })
            }

            if (err) {
              resolve(
                `${this.appConfig.clientWebappRedirectUrl}?error=${encodeURIComponent(err.message)}`
              )
              return
            }

            if (!user) {
              resolve(this.appConfig.clientWebappRedirectUrl)
              return
            }

            req.logIn(user, loginErr => {
              if (loginErr) {
                resolve(
                  this._getClientRedirectUrlWithError('microsoft_generic_error')
                )
                return
              }

              resolve(this.appConfig.clientWebappRedirectUrl)
            })
          }
        )(req, res, next)
      })
    } catch (error) {
      this.environment.logger.error({
        message: 'Unhandled error in Entra login route:',
        error: getExceptionMessage(error),
        stack: error instanceof Error ? error.stack : undefined
      })

      return this._getClientRedirectUrlWithError('microsoft_generic_error')
    }
  }

  /**
   * Persists Entra credentials in AKV for subsequent OIDC authentication.
   */
  async storeEntraIdConfig(
    body: LoginDomain.EntraIdConfigUpsertRequest,
    requestId?: string,
    userId?: string
  ): Promise<LoginDomain.EntraIdConfigUpsertResponse> {
    await Promise.all([
      this.environment.dataService.setKeyValue(
        AkvKey.EntraTenantId,
        body.tenantId.trim(),
        requestId,
        userId
      ),
      this.environment.dataService.setKeyValue(
        AkvKey.EntraClientId,
        body.clientId.trim(),
        requestId,
        userId
      ),
      this.environment.dataService.setKeyValue(
        AkvKey.EntraClientSecret,
        body.clientSecret.trim(),
        requestId,
        userId
      )
    ])

    return {
      message: 'Microsoft Entra ID configuration saved'
    }
  }
  /**
   * Performs local logout and always completes the request.
   */
  async logout(req: RequestWithAuth): Promise<void> {
    await new Promise<void>(resolve => {
      req.logout(err => {
        if (err) {
          this.environment.logger.error({
            message: 'Local logout error',
            metadata: {
              error: err.message
            }
          })
        }

        resolve()
      })
    })
  }

  /**
   * Requests a magic link and returns success payload.
   * Errors are thrown and handled by ValidatorMiddlewareFactory.
   */
  async requestMagicLink(
    req: Request,
    body: LoginDomain.MagicLinkEmailCreateRequest,
    requestId: string
  ): Promise<LoginDomain.MagicLinkEmailCreateResponse> {
    const { email } = body

    this._validateMagicLinkEmail(email)

    return await this.environment.magicLinkService.sendMagicLink(
      email,
      requestId,
      normalizeClientIp(req.ip)
    )
  }

  /**
   * Verifies a magic link code/token and returns the client redirect URL.
   */
  async verifyMagicLink(
    req: Request,
    query: LoginDomain.MagicLinkEmailVerifyQuery,
    requestId: string
  ): Promise<string> {
    const { logger } = this.environment
    let email = ''

    try {
      const { token, code } = query

      if (code) {
        const result = this.environment.magicLinkService.verifyCode(code)

        if (!result) {
          logger.error({
            message: 'Invalid code',
            requestId,
            metadata: { code }
          })

          return this._getClientRedirectUrlWithError('email_invalid_code')
        }

        if (result.expired) {
          logger.error({
            message: 'Expired code',
            requestId,
            metadata: { code }
          })

          return this._getClientRedirectUrlWithError('email_expired_code')
        }

        email = result.email
      } else {
        if (!token) {
          logger.error({
            message: 'No token or code provided',
            requestId
          })

          return this._getClientRedirectUrlWithError('email_missing_token_code')
        }

        const userInfo = this.environment.magicLinkService.verifyToken(token)

        if (!userInfo) {
          logger.error({
            message: 'Invalid or expired magic link token',
            requestId
          })

          return this._getClientRedirectUrlWithError('email_invalid_token')
        }

        email = userInfo.email
      }

      try {
        const result =
          await this.environment.magicLinkService.createUserFromEmail(
            email,
            requestId
          )

        if (result.status === 'failure') {
          logger.warn({
            message: result.error,
            requestId,
            metadata: {
              email
            }
          })

          return this._getClientRedirectUrlWithError(result.error)
        }

        const user: Express.User = {
          email: result.email
        }

        const loginError = await this._loginUser(req, user)

        if (loginError) {
          logger.error({
            message: 'Failed to login user with magic link',
            requestId,
            metadata: {
              error: loginError.message
            }
          })

          return this._getClientRedirectUrlWithError('email_generic_error')
        }

        logger.info({
          message: 'Magic link authentication successful',
          requestId,
          metadata: {
            email
          }
        })

        return this.appConfig.clientWebappRedirectUrl
      } catch (error) {
        logger.error({
          message: 'Error creating/getting user during magic link verification',
          requestId,
          metadata: {
            email,
            error: getExceptionMessage(error)
          }
        })

        throw error
      }
    } catch (error) {
      logger.error({
        message: 'Error verifying magic link',
        metadata: {
          error: getExceptionMessage(error)
        }
      })

      return this._getClientRedirectUrlWithError('email_generic_error')
    }
  }

  /**
   * Protected Utility Methods
   */

  /**
   * Builds a redirect URL with an error query parameter.
   */
  protected _getClientRedirectUrlWithError(errorCode: string): string {
    return `${this.appConfig.clientWebappRedirectUrl}?error=${encodeURIComponent(errorCode)}`
  }

  /**
   * Private Implementation
   */

  /**
   * Promisified wrapper around req.login.
   */
  private async _loginUser(
    req: Request,
    user: Express.User
  ): Promise<Error | null> {
    return await new Promise(resolve => {
      req.login(user, err => {
        if (err) {
          resolve(err)
          return
        }

        if (!req.session) {
          resolve(new Error('Session unavailable during login'))
          return
        }

        req.session.save(saveErr => {
          resolve(saveErr || null)
        })
      })
    })
  }

  /**
   * Validates email input before requesting magic link.
   */
  private _validateMagicLinkEmail(email: string): void {
    try {
      if (!validateEmail(email)) {
        throw new ValidationError('Invalid email format')
      }
    } catch (error) {
      if (error instanceof CustomError) {
        throw error
      }

      throw new ValidationError(
        getExceptionMessage(error, 'Email validation failed')
      )
    }
  }

  /**
   * Returns the response object for middleware-based flows.
   */
  private _getResponse(req: Request) {
    if (!req.res) {
      throw new Error('Response object unavailable in request context')
    }

    return req.res
  }

  /**
   * Safely extracts a readable message from Passport auth info payloads.
   */
  private _extractAuthInfoMessage(info: unknown): string {
    if (typeof info === 'string') {
      return info
    }

    if (info && typeof info === 'object' && 'message' in info) {
      return String(info.message || '')
    }

    return ''
  }
}
