import type { NextFunction, Request } from 'express'
import { z } from 'zod'
import { getExceptionMessage } from '@/library-common-resources/errors/exceptions'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'

/**
 * Controller for the Entra ID configuration test flow.
 * Credentials are read from AKV — the UI saves them before opening the test tab.
 * The isolated entra-test session namespace keeps the main app session untouched.
 */
export class AuthEntraConfigurationController extends BaseEnvironment {
  /**
   * Starts the Entra connection test OpenID flow.
   * Credentials are read from AKV via the test strategy.
   */
  async startEntraTestAuth(
    req: Request,
    next: NextFunction
  ): Promise<string | null> {
    const res = this._getResponse(req)

    // Mark this session as a test flow so the callback can distinguish
    req.session.entraTestResult = { status: 'pending' }

    try {
      await this.environment.authEntraConfigurationService.registerEntraTestStrategyFromAKV()
    } catch (error) {
      this.environment.logger.error({
        message: 'Failed to register Entra test strategy from AKV',
        metadata: { error: getExceptionMessage(error) }
      })

      return this._errorRedirect('microsoft_generic_error')
    }

    this.environment.passport.authenticate('entra-test', {
      failureRedirect: this._testResultUrl('error', 'auth_failed'),
      failureMessage: true,
      prompt: 'select_account'
    })(req, res, next)

    return null
  }

  /**
   * Handles the Entra test OAuth callback.
   * Stores the result in session for the original tab's poller.
   * Does NOT call req.logIn — the test session is isolated.
   */
  async handleEntraTestAuthReturn(
    req: Request,
    next: NextFunction
  ): Promise<string> {
    const res = this._getResponse(req)

    try {
      await this.environment.authEntraConfigurationService.registerEntraTestStrategyFromAKV()

      return await new Promise<string>(resolve => {
        this.environment.passport.authenticate(
          'entra-test',
          (
            err: Error | null,
            user: Express.User | false | null,
            _info?: unknown
          ) => {
            if (err || !user) {
              req.session.entraTestResult = {
                // Preserve any existing test result info (like permissions) when setting error status
                ...req.session.entraTestResult,
                status: 'error',
                message: err?.message || 'authentication_failed'
              }

              resolve(
                this._testResultUrl('error', err?.message || 'auth_failed')
              )
              return
            }

            const parsedUser = z
              .object({ email: z.string().email().optional() })
              .safeParse(user)

            req.session.entraTestResult = {
              // Preserve any existing test result info (like permissions) when setting success status
              ...req.session.entraTestResult,
              status: 'success',
              loginEmail: parsedUser.success ? parsedUser.data.email : undefined
            }

            resolve(this._testResultUrl('success'))
          }
        )(req, res, next)
      })
    } catch (error) {
      this.environment.logger.error({
        message: 'Unhandled error in Entra test callback',
        error: getExceptionMessage(error),
        stack: error instanceof Error ? error.stack : undefined
      })

      req.session.entraTestResult = {
        // Preserve any existing test result info when setting error status
        ...req.session.entraTestResult,
        status: 'error',
        message: getExceptionMessage(error)
      }

      return this._testResultUrl('error', 'microsoft_generic_error')
    }
  }

  /**
   * Builds a redirect URL to the Entra test result page within the client webapp.
   */
  private _testResultUrl(
    status: 'success' | 'error',
    errorCode?: string
  ): string {
    const baseUrl = `${this.appConfig.clientWebappBaseUrl}/entra/test-result`

    if (status === 'success') {
      return `${baseUrl}?status=success`
    }

    return `${baseUrl}?status=error&code=${encodeURIComponent(errorCode || 'unknown_error')}`
  }

  /**
   * Builds a redirect URL with an error query parameter for the main client webapp.
   */
  private _errorRedirect(errorCode: string): string {
    return `${this.appConfig.clientWebappRedirectUrl}?error=${encodeURIComponent(errorCode)}`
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
}
