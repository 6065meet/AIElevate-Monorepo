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
   * Applies the ElasticSearch configuration using the provided settings
   */
  async applyConfiguration(
    body: ProductSetupDomain.ProductSetupRequest,
    requestId?: string
  ): Promise<ProductSetupDomain.ProductSetupResponse> {
    const currentConfig =
      await this.environment.productSetupService.config(requestId)

    const adminEmail =
      await this.environment.productSetupService.getAdminEmailFromAKV(requestId)

    const remappedBody: ProductSetupDomain.ProductSetupGatewayRequest = {
      config: {
        host: body.host,
        basic_user: body.username,
        basic_pass: body.password,
        ca_certs: body.certificate,
        verify_certs: currentConfig?.config?.verify_certs ?? true,
        request_timeout: currentConfig?.config?.request_timeout ?? 30
      },
      admin_email: adminEmail
    }

    return await this.environment.productSetupService.configApply(
      remappedBody,
      requestId
    )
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
      await this.environment.productSetupService.getAdminEmailFromAKV(requestId)

    const remappedBody: ProductSetupDomain.ProductSetupGatewayRequest = {
      config: {
        host: body.host,
        basic_user: body.username,
        basic_pass: body.password,
        ca_certs: body.certificate,
        verify_certs: currentConfig?.config?.verify_certs ?? true,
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
   * Returns the status of the ElasticSearch service
   */
  async status(
    requestId?: string
  ): Promise<ProductSetupDomain.ProductSetupStatusResponse> {
    return await this.environment.productSetupService.status(requestId)
  }
}
