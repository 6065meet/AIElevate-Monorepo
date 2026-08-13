import { getExceptionMessage } from '@/library-common-resources/errors/exceptions'
import type { SecuritySettingsDomain } from '@/library-common-resources/validators/domains/SecuritySettings'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'

export class SecurityController extends BaseEnvironment {
  async getSecurityConfig(
    requestId?: string,
    userId?: string
  ): Promise<SecuritySettingsDomain.SecuritySettingsGetResponse> {
    try {
      const result = await this.environment.dataService.getDocument(
        'security_settings',
        'configuration',
        requestId,
        userId
      )
      return result
    } catch (error) {
      this.logger.error({
        message: 'Error getting security config',
        requestId,
        userId,
        error: getExceptionMessage(error)
      })
      throw error
    }
  }

  async updateSecurityConfig(
    requestBody: SecuritySettingsDomain.SecuritySettingsCreateRequest,
    requestId?: string,
    userId?: string
  ): Promise<SecuritySettingsDomain.SecuritySettingsCreateResponse> {
    try {
      const result = await this.environment.dataService.create_update_Document(
        'security_settings',
        'configuration',
        requestBody.config,
        requestId,
        userId
      )

      this.environment.accessControlService.refreshConfig()

      return {
        success: true,
        message: 'Security settings updated successfully'
      }
    } catch (error) {
      this.logger.error({
        message: 'Error updating security config',
        requestId,
        userId,
        error: getExceptionMessage(error)
      })
      throw error
    }
  }
}
