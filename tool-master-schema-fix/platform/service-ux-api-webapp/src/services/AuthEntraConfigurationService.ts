import type { Request } from 'express'
import type {
  IOIDCStrategyOptionWithRequest,
  IProfile,
  VerifyCallback
} from 'passport-azure-ad'
import { AkvKey } from '@/library-common-resources/constants'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'
import type { AuthStrategyProvider } from '@/src/services/AuthenticationService'

/**
 * Service for the Entra ID configuration test flow.
 * Registers a minimal Entra strategy that only validates the Microsoft profile
 * — no user lookup, creation, or role assignment.
 */
export class AuthEntraConfigurationService extends BaseEnvironment {
  /**
   * Reads Entra credentials from AKV and registers a minimal test strategy.
   */
  async registerEntraTestStrategyFromAKV(): Promise<void> {
    const tenantId = await this._getRequiredCredential(AkvKey.EntraTenantId)
    const clientId = await this._getRequiredCredential(AkvKey.EntraClientId)
    const clientSecret = await this._getRequiredCredential(
      AkvKey.EntraClientSecret
    )

    this._registerMinimalStrategy({ tenantId, clientId, clientSecret })
  }

  /**
   * Registers a minimal Entra strategy for connection testing.
   * Only verifies that Microsoft returned a profile with an email + required permissions.
   */
  private _registerMinimalStrategy(config: {
    tenantId: string
    clientId: string
    clientSecret: string
  }): void {
    const strategyOptions: IOIDCStrategyOptionWithRequest = {
      identityMetadata: `https://login.microsoftonline.com/${config.tenantId}/v2.0/.well-known/openid-configuration`,
      clientID: config.clientId,
      clientSecret: config.clientSecret,
      responseType: 'code',
      responseMode: 'query',
      redirectUrl: this.appConfig.entra.redirectUrl,
      allowHttpForRedirectUrl: this.appConfig.entra.allowHttpForRedirectUrl,
      validateIssuer: this.appConfig.entra.validateIssuer,
      issuer: this.appConfig.entra.issuer,
      passReqToCallback: true,
      // GroupMember.Read.All + User.Read are needed for the permission check
      scope: [
        ...this.appConfig.entra.scope,
        'GroupMember.Read.All',
        'User.Read'
      ]
    }

    const provider: AuthStrategyProvider = {
      name: 'entra-test',
      strategy: new this.environment.passportAzureAd.OIDCStrategy(
        strategyOptions,
        (
          req: Request,
          _iss: string,
          _sub: string,
          profile: IProfile,
          accessToken: string,
          _refreshToken: string,
          done: VerifyCallback
        ) => {
          if (!profile) {
            return done(new Error('No profile was returned by Azure AD'))
          }

          const email = (
            profile._json?.email || profile._json?.preferred_username
          )?.toLowerCase()

          if (!email) {
            return done(new Error('No email was returned by Azure AD'))
          }

          // Validate that the required delegated permissions are present
          const scp = this._getAccessTokenClaim(accessToken, 'scp') ?? ''

          const hasRequiredPermissions =
            scp.split(' ').includes('GroupMember.Read.All') &&
            scp.split(' ').includes('User.Read')

          if (req.session.entraTestResult?.status === 'pending') {
            req.session.entraTestResult.hasRequiredPermissions =
              hasRequiredPermissions
          }

          return done(null, { email })
        }
      )
    }

    this.environment.authenticationService.registerStrategy(provider)
  }

  /**
   * Reads a required credential from AKV.
   */
  private async _getRequiredCredential(key: AkvKey): Promise<string> {
    const response = await this.environment.dataService.getKeyValue(key)
    const value = response.value?.trim()

    if (!value) {
      throw new Error(`Missing Entra configuration value for ${key}`)
    }

    return value
  }

  /**
   * Decodes a JWT access token and extracts a single claim.
   */
  private _getAccessTokenClaim(
    accessToken: string,
    claim: string
  ): string | null {
    try {
      const payload = accessToken.split('.')[1]
      if (!payload) return null

      const decoded = Buffer.from(payload, 'base64').toString('utf8')
      const parsed = JSON.parse(decoded)

      return parsed[claim] ?? null
    } catch {
      return null
    }
  }
}
