import { SecuritySettingsDomain } from '@/library-common-resources/validators/domains/SecuritySettings'
import { Endpoint } from '@/src/types/endpoints'
import RestServiceBase from './RestServiceBase'

export default class SecuritySettingsRestService extends RestServiceBase {
  async getSecuritySettings(
    request: SecuritySettingsDomain.SecuritySettingsGetRequest
  ): Promise<SecuritySettingsDomain.SecuritySettingsGetResponse> {
    return this.get({
      endpoint: Endpoint.SECURITY_SETTINGS_URL,
      request,
      requestSchema:
        SecuritySettingsDomain.validators.SecuritySettingsGetRequestSchema,
      responseSchema:
        SecuritySettingsDomain.validators.SecuritySettingsGetResponseSchema
    })
  }

  async postSecuritySettings(
    request: SecuritySettingsDomain.SecuritySettingsCreateRequest
  ): Promise<SecuritySettingsDomain.SecuritySettingsCreateResponse> {
    return this.post({
      endpoint: Endpoint.SECURITY_SETTINGS_URL,
      request,
      requestSchema:
        SecuritySettingsDomain.validators.SecuritySettingsCreateRequestSchema,
      responseSchema:
        SecuritySettingsDomain.validators.SecuritySettingsCreateResponseSchema
    })
  }
}
