import { ProductSetupDomain } from '@/library-common-resources/validators/domains/ProductSetup'
import { Endpoint } from '@/src/types/endpoints'
import RestServiceBase from './RestServiceBase'

/**
 * REST service for product setup-related API operations
 * Provides methods for managing product configuration and status
 */
export default class ProductSetupRestService extends RestServiceBase {
  /**
   * Retrieves the current product setup configuration
   */
  async config(): Promise<ProductSetupDomain.ProductSetupConfigResponse> {
    return this.get({
      endpoint: Endpoint.PRODUCT_SETUP_CONFIG,
      responseSchema:
        ProductSetupDomain.validators.ProductSetupConfigResponseSchema
    })
  }

  /**
   * Applies the product setup configuration
   */
  async configApply(
    data: ProductSetupDomain.ProductSetupRequest
  ): Promise<ProductSetupDomain.ProductSetupResponse> {
    return this.post({
      endpoint: Endpoint.PRODUCT_SETUP_CONFIG_APPLY,
      request: data,
      requestSchema: ProductSetupDomain.validators.ProductSetupRequestSchema,
      responseSchema: ProductSetupDomain.validators.ProductSetupResponseSchema
    })
  }

  /**
   * Tests the product setup configuration
   */
  async configTest(
    data: ProductSetupDomain.ProductSetupRequest
  ): Promise<ProductSetupDomain.ProductSetupResponse> {
    return this.post({
      endpoint: Endpoint.PRODUCT_SETUP_CONFIG_TEST,
      request: data,
      requestSchema: ProductSetupDomain.validators.ProductSetupRequestSchema,
      responseSchema: ProductSetupDomain.validators.ProductSetupResponseSchema
    })
  }

  /**
   * Retrieves the current product setup status
   */
  async status(): Promise<ProductSetupDomain.ProductSetupStatusResponse> {
    return this.get({
      endpoint: Endpoint.PRODUCT_SETUP_STATUS,
      responseSchema:
        ProductSetupDomain.validators.ProductSetupStatusResponseSchema
    })
  }
}
