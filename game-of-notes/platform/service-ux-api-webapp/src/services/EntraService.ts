import querystring from 'node:querystring'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'
import { grantAccessConfig } from '../config'

export class EntraService extends BaseEnvironment {
  generateConsentUrl(): string {
    const baseUrl = `https://login.microsoftonline.com/${grantAccessConfig.tenantId}/adminconsent`

    const queryParams = querystring.stringify({
      client_id: grantAccessConfig.clientID,
      redirect_uri: grantAccessConfig.grantAccessRedirectUrl
    })

    return `${baseUrl}?${queryParams}`
  }

  async getClientCredentialsToken(tenantId: string): Promise<string> {
    // Validate tenantId to ensure it matches the expected GUID format
    const tenantIdRegex =
      /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/
    if (!tenantIdRegex.test(tenantId)) {
      throw new Error('Invalid tenant ID format')
    }

    const tokenUrl = `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`

    const params = new URLSearchParams({
      client_id: grantAccessConfig.clientID,
      client_secret: grantAccessConfig.clientSecret,
      scope: 'https://graph.microsoft.com/.default',
      grant_type: 'client_credentials'
    })

    try {
      const response = await this.environment.fetchClient.post(
        tokenUrl,
        params,
        {
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
        }
      )

      const accessToken = response.data.access_token
      if (!accessToken) {
        throw new Error('No access token received from OAuth endpoint')
      }

      return accessToken
    } catch (error: any) {
      this.logger.error({
        message: 'Failed to retrieve client credentials token',
        tenant_id: tenantId,
        error: error.response?.data || error.message
      })
      throw new Error('Unable to get client credentials token')
    }
  }

  async validateTenant(tenantId: string): Promise<
    | {
        status: 'success'
      }
    | {
        status: 'failure'
        error: string
        missingPermissions?: string[]
      }
  > {
    try {
      const accessToken = await this.getClientCredentialsToken(tenantId)
      const permissionsCheck = await this.checkDelegatedPermissions(
        tenantId,
        accessToken
      )

      if (!permissionsCheck.allGranted) {
        return {
          status: 'failure',
          error: 'Required delegated permissions not granted for this tenant',
          missingPermissions: permissionsCheck.missingPermissions
        }
      }

      return { status: 'success' }
    } catch (err: any) {
      this.logger.error({
        message: 'Tenant validation failed',
        tenant_id: tenantId,
        error: err.message
      })
      return { status: 'failure', error: err.message }
    }
  }

  private async checkDelegatedPermissions(
    tenantId: string,
    accessToken: string
  ): Promise<{
    allGranted: boolean
    missingPermissions: string[]
    grantedPermissions: string[]
  }> {
    const requiredPermissions = ['email', 'openid', 'profile', 'User.Read']

    try {
      // Check if service principal exists (basic consent check)
      const servicePrincipalUrl = `https://graph.microsoft.com/v1.0/servicePrincipals?$filter=appId eq '${grantAccessConfig.clientID}'&$select=id,appId,displayName`

      const spResponse = await this.environment.fetchClient.get(
        servicePrincipalUrl,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json'
          }
        }
      )

      if (!spResponse.data.value || spResponse.data.value.length === 0) {
        return {
          allGranted: false,
          missingPermissions: requiredPermissions,
          grantedPermissions: []
        }
      }

      const servicePrincipal = spResponse.data.value[0]

      // Check actual OAuth2 permission grants
      const grantsUrl = `https://graph.microsoft.com/v1.0/servicePrincipals/${servicePrincipal.id}/oauth2PermissionGrants`

      const grantsResponse = await this.environment.fetchClient.get(grantsUrl, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          Accept: 'application/json'
        },
        timeout: 5000
      })

      if (grantsResponse.status === 200 && grantsResponse.data.value) {
        // Look for admin consent grants (consentType: "AllPrincipals")
        const adminConsentGrant = grantsResponse.data.value.find(
          (grant: any) => grant.consentType === 'AllPrincipals'
        )

        if (adminConsentGrant?.scope) {
          const grantedScopes = adminConsentGrant.scope
            .split(' ')
            .filter((s: string) => s.trim())
          const grantedPermissions = grantedScopes.filter((scope: string) =>
            requiredPermissions.includes(scope)
          )
          const missingPermissions = requiredPermissions.filter(
            (perm: string) => !grantedScopes.includes(perm)
          )

          return {
            allGranted: missingPermissions.length === 0,
            missingPermissions,
            grantedPermissions
          }
        }
      }

      // No admin consent found
      return {
        allGranted: false,
        missingPermissions: requiredPermissions,
        grantedPermissions: []
      }
    } catch (error: any) {
      this.logger.error({
        message: 'Failed to check delegated permissions',
        tenant_id: tenantId,
        error: error.response?.data || error.message
      })

      return {
        allGranted: false,
        missingPermissions: requiredPermissions,
        grantedPermissions: []
      }
    }
  }
}
