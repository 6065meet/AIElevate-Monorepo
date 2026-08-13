import type { LoginDomain } from '@/library-common-resources/validators/domains/Login'
import { Endpoint } from '@/src/types/endpoints'
import RestServiceBase from './RestServiceBase'

/**
 * REST service for authentication method status management
 * Handles GET/PUT operations for enabling/disabling authentication methods
 */
export default class AuthMethodRestService extends RestServiceBase {
  /**
   * Gets authentication method status
   */
  async getAuthMethodStatus(
    methodId: LoginDomain.AuthenticationMethodId
  ): Promise<{ active: boolean }> {
    return await this._getJSON(Endpoint.LOGIN_METHOD_STATUS, { type: methodId })
  }

  /**
   * Updates authentication method status
   */
  async putAuthMethodStatus(
    methodId: LoginDomain.AuthenticationMethodId,
    payload: { active: boolean }
  ): Promise<void> {
    return await this._putJSON(Endpoint.LOGIN_METHOD_STATUS, payload, {
      type: methodId
    })
  }
}
