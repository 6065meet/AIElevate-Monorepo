import type { Request } from 'express'
import type { LoginDomain } from '@/library-common-resources/validators/domains/Login'
import type { ProductSetupDomain } from '@/library-common-resources/validators/domains/ProductSetup'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'

export class ProductSetupController extends BaseEnvironment {
  /**
   * Retrieves the current ElasticSearch configuration
   */
  async config(
    requestId?: string
  ): Promise<ProductSetupDomain.ProductSetupConfigResponse> {
    return await this.environment.productSetupService.config(requestId)
  }

  /**
   * Applies ES configuration.
   *
   * When the caller passes user‑provided credentials (self‑managed "Continue"
   * button) they are forwarded to the gateway.  Otherwise credentials are read
   * from AKV / the gateway (SaaS auto‑bootstrap path).
   */
  async applyConfiguration(
    body: ProductSetupDomain.ProductSetupRequest | null | undefined,
    requestId?: string
  ): Promise<ProductSetupDomain.ProductSetupResponse> {
    if (
      body &&
      (body.host || body.username || body.password || body.certificate)
    ) {
      const remappedBody = await this._buildGatewayRequest(body, {
        requestTimeoutDefault: 30,
        requestId
      })

      return await this.environment.productSetupService.configApply(
        remappedBody,
        requestId
      )
    }

    return await this.environment.productSetupService.bootstrapSaas(requestId)
  }

  /**
   * Tests the connection to the ElasticSearch service using the provided configuration
   */
  async testElasticSearchConnection(
    body: ProductSetupDomain.ProductSetupRequest,
    requestId?: string
  ): Promise<ProductSetupDomain.ProductSetupResponse> {
    const currentConfig =
      await this.environment.productSetupService.config(requestId)
    const adminEmail =
      await this.environment.productSetupService.getRequiredAdminEmailFromAKV(
        requestId
      )

    const remappedBody: ProductSetupDomain.ProductSetupGatewayRequest = {
      config: {
        host: body.host,
        basic_user: body.username,
        basic_pass: body.password,
        ca_certs: body.certificate,
        request_timeout: currentConfig?.config?.request_timeout ?? 30
      },
      admin_email: adminEmail
    }

    return await this.environment.productSetupService.configTest(
      remappedBody,
      requestId
    )
  }

  /**
   * Tests recovery configuration for ES credentials.
   * This path intentionally avoids requiring existing user/session state.
   */
  async testRecoveryElasticSearchConnection(
    body: ProductSetupDomain.ProductSetupRequest,
    requestId?: string
  ): Promise<ProductSetupDomain.ProductSetupResponse> {
    const remappedBody = await this._buildGatewayRequest(body, {
      requestTimeoutDefault: 30,
      requestId
    })

    return await this.environment.productSetupService.configTest(
      remappedBody,
      requestId
    )
  }

  /**
   * Returns the status of the ElasticSearch service
   */
  async status(
    requestId?: string
  ): Promise<ProductSetupDomain.ProductSetupStatusResponse> {
    return await this.environment.productSetupService.status(requestId)
  }

  /**
   * Returns whether the platform needs onboarding (ES down or admin email not configured)
   * and whether it is SaaS-managed by Ailevate.
   */
  async needsOnboarding(
    requestId?: string,
    forceSaas?: boolean
  ): Promise<ProductSetupDomain.ProductSetupNeedsOnboardingResponse> {
    const service = this.environment.productSetupService
    const [needsOnboarding, isSaasManaged] = await Promise.all([
      service.needsOnboarding(requestId),
      service.isSaasManaged(requestId, forceSaas)
    ])

    return { needsOnboarding, isSaasManaged }
  }

  /**
   * Returns the AKV-configured admin email without leaking ES infrastructure details.
   * Safe to call before onboarding authentication.
   */
  async getAdminEmail(
    requestId?: string
  ): Promise<ProductSetupDomain.ProductSetupAdminEmailResponse> {
    const admin_email =
      await this.environment.productSetupService.getAdminEmailFromAKV(requestId)

    return { admin_email }
  }

  /**
   * Requests a setup magic link to the AKV-configured admin email.
   */
  async requestSetupMagicLink(
    requestId: string
  ): Promise<LoginDomain.MagicLinkEmailCreateResponse> {
    const adminEmail =
      await this.environment.productSetupService.getRequiredAdminEmailFromAKV(
        requestId
      )

    return await this.environment.magicLinkService.sendProductSetupMagicLink(
      adminEmail,
      requestId
    )
  }

  /**
   * Persists onboarding admin email in AKV.
   */
  async saveSetupAdminEmail(
    body: ProductSetupDomain.ProductSetupAdminEmailRequest,
    requestId?: string
  ): Promise<ProductSetupDomain.ProductSetupResponse> {
    await this.environment.productSetupService.storeAdminEmailInAKV(
      body.admin_email,
      requestId
    )

    return { ok: true }
  }

  /**
   * Ensures onboarding admin user exists in DB from AKV-configured email.
   */
  async saveSetupAdminUser(
    body: ProductSetupDomain.ProductSetupAdminEmailRequest,
    requestId?: string
  ): Promise<ProductSetupDomain.ProductSetupResponse> {
    await this.environment.productSetupService.ensureAdminUserInDBFromAKV(
      body.admin_email,
      requestId
    )

    return { ok: true }
  }

  /**
   * Logs out onboarding user session and clears onboarding cookie.
   */
  async logoutOnboardingSession(
    req: Request,
    requestId?: string
  ): Promise<void> {
    await this.environment.authenticationService.logoutOnboardingSession(
      req,
      requestId
    )
  }

  /**
   * Verifies onboarding/setup magic link and creates onboarding session without DB interaction.
   */
  async verifySetupMagicLink(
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
            message: 'Invalid setup magic-link code',
            requestId,
            metadata: { code }
          })

          return this._getClientRedirectUrlWithError('email_invalid_code')
        }

        if (result.expired) {
          logger.error({
            message: 'Expired setup magic-link code',
            requestId,
            metadata: { code }
          })

          return this._getClientRedirectUrlWithError('email_expired_code')
        }

        email = result.email
      } else {
        if (!token) {
          logger.error({
            message: 'No setup token or code provided',
            requestId
          })

          return this._getClientRedirectUrlWithError('email_missing_token_code')
        }

        const userInfo = this.environment.magicLinkService.verifyToken(token)

        if (!userInfo) {
          logger.error({
            message: 'Invalid or expired setup magic-link token',
            requestId
          })

          return this._getClientRedirectUrlWithError('email_invalid_token')
        }

        email = userInfo.email
      }

      const loginError = await this._loginSetupUser(req, { email })
      if (loginError) {
        logger.error({
          message:
            'Failed onboarding session login after setup magic-link verification',
          requestId,
          metadata: {
            email,
            error: loginError.message
          }
        })

        return this._getClientRedirectUrlWithError('email_generic_error')
      }

      return this.appConfig.clientOnboardingWebappRedirectUrl
    } catch (error) {
      logger.error({
        message: 'Error verifying setup magic link',
        requestId,
        metadata: {
          error: String(error)
        }
      })

      return this._getClientRedirectUrlWithError('email_generic_error')
    }
  }

  /**
   * Promisified wrapper around req.login for onboarding session creation.
   */
  private async _loginSetupUser(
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
          resolve(new Error('Session unavailable during onboarding login'))
          return
        }

        req.session.save(saveErr => {
          resolve(saveErr || null)
        })
      })
    })
  }

  /**
   * Private
   */

  /**
   * Builds the gateway request object for config apply/test operations.
   */
  private async _buildGatewayRequest(
    body: ProductSetupDomain.ProductSetupRequest,
    options?: {
      requestTimeoutDefault?: number
      requestId?: string
    }
  ): Promise<ProductSetupDomain.ProductSetupGatewayRequest> {
    const requestTimeoutDefault = options?.requestTimeoutDefault ?? 30
    const adminEmail =
      await this.environment.productSetupService.getRequiredAdminEmailFromAKV(
        options?.requestId
      )

    return {
      config: {
        host: body.host,
        basic_user: body.username,
        basic_pass: body.password,
        ca_certs: body.certificate,
        request_timeout: requestTimeoutDefault
      },
      admin_email: adminEmail
    }
  }

  /**
   * Builds a redirect URL with an error query parameter.
   */
  private _getClientRedirectUrlWithError(errorCode: string): string {
    return `${this.appConfig.clientOnboardingWebappRedirectUrl}?error=${encodeURIComponent(errorCode)}`
  }
}
