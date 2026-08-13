import { BaseEnvironment } from '@/src/environment/BaseEnvironment'

export class EntraManager extends BaseEnvironment {
  generateConsentUrl(): string {
    return this.environment.entraService.generateConsentUrl()
  }

  async validateTenant(tenantId: string): Promise<any> {
    try {
      const result =
        await this.environment.entraService.validateTenant(tenantId)
      return result
    } catch (error) {
      this.logger.error({
        message: 'Error validating tenant',
        error: error instanceof Error ? error.message : String(error)
      })
      throw error
    }
  }
}
