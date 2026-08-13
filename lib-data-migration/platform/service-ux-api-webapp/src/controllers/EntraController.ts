import { BaseEnvironment } from '@/src/environment/BaseEnvironment'

export class EntraController extends BaseEnvironment {
  /**
   * Returns the consent URL to redirect the user.
   */
  generateConsentUrl(): string {
    return this.environment.entraManager.generateConsentUrl()
  }

  async validateTenant(tenantId: string) {
    return await this.environment.entraManager.validateTenant(tenantId)
  }
}
