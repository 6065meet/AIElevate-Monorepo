import { LoginDomain } from '@/library-common-resources/validators/domains/Login'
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

  /**
   * Stores Entra ID credentials used to enable Microsoft sign-in.
   */
  async saveEntraIdConfiguration(
    payload: LoginDomain.EntraIdConfigUpsertRequest
  ): Promise<LoginDomain.EntraIdConfigUpsertResponse> {
    return await this.post({
      endpoint: Endpoint.ENTRA_ID_CONFIGURATION,
      request: payload,
      requestSchema: LoginDomain.validators.EntraIdConfigUpsertRequestSchema,
      responseSchema: LoginDomain.validators.EntraIdConfigUpsertResponseSchema
    })
  }

  /**
   * Polls the status of an in-flight Entra connection test.
   */
  async getEntraTestStatus(): Promise<LoginDomain.EntraIdTestStatusResponse> {
    return await this._getJSON(Endpoint.ENTRA_ID_TEST_STATUS)
  }

  /**
   * Clears the Entra test result from the session after consumption.
   */
  async clearEntraTestResult(): Promise<void> {
    return await this._postJSON(Endpoint.ENTRA_ID_TEST_CLEAR, {})
  }
}
