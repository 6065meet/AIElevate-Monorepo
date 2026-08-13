import { getExceptionMessage } from '@/library-common-resources/errors/exceptions'
import type { Nullable } from '@/library-common-resources/types/helpers'
import type { ProductSetupDomain } from '@/library-common-resources/validators/domains/ProductSetup'
import { appConfig } from '@/src/config'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'
import { isDefined } from '@/src/lib/isDefined'
import { logger } from '@/src/lib/logger'

/**
 * Service to get product setup related data.
 */
export class ProductSetupService extends BaseEnvironment {
  private _onPrem: Nullable<boolean> = null

  async config(
    requestId?: string
  ): Promise<ProductSetupDomain.ProductSetupConfigResponse> {
    const url = `${appConfig.apiGatewayUrl}/data/api/v1/product-setup/config`
    try {
      const response = await this.environment.fetchClient.get(url)

      return response.data
    } catch (error) {
      logger.error({
        message: 'Gateway call failed to get product setup configuration',
        requestId: requestId,
        metadata: {
          error: getExceptionMessage(error)
        }
      })
      throw error
    }
  }

  async configApply(
    body: ProductSetupDomain.ProductSetupGatewayRequest,
    requestId?: string
  ): Promise<ProductSetupDomain.ProductSetupResponse> {
    const url = `${appConfig.apiGatewayUrl}/data/api/v1/product-setup/config/apply`
    try {
      const response = await this.environment.fetchClient.post(url, body, {
        headers: { 'Content-Type': 'application/json' }
      })

      return response.data
    } catch (error) {
      logger.error({
        message: 'Gateway call failed while applying configuration',
        requestId: requestId,
        metadata: {
          error: getExceptionMessage(error)
        }
      })
      throw error
    }
  }

  async configTest(
    body: ProductSetupDomain.ProductSetupGatewayRequest,
    requestId?: string
  ): Promise<ProductSetupDomain.ProductSetupResponse> {
    const url = `${appConfig.apiGatewayUrl}/data/api/v1/product-setup/config/test`
    try {
      const response = await this.environment.fetchClient.post(url, body, {
        headers: { 'Content-Type': 'application/json' }
      })

      return response.data
    } catch (error) {
      logger.error({
        message: 'Gateway call failed while testing configuration',
        requestId: requestId,
        metadata: {
          error: getExceptionMessage(error)
        }
      })
      throw error
    }
  }

  async status(
    requestId?: string
  ): Promise<ProductSetupDomain.ProductSetupStatusResponse> {
    const url = `${appConfig.apiGatewayUrl}/data/api/v1/product-setup/status`
    try {
      const response = await this.environment.fetchClient.get(url)

      return response.data
    } catch (error) {
      logger.error({
        message: 'Gateway call failed while getting product setup status',
        requestId: requestId,
        metadata: {
          error: getExceptionMessage(error)
        }
      })
      throw error
    }
  }

  /**
   * Returns true if the product is running in an on-premise environment.
   */
  async isOnPrem(): Promise<boolean> {
    if (isDefined(this._onPrem)) {
      return this._onPrem
    }

    try {
      const response = await this.status('system')
      this._onPrem = response.on_prem

      if (!isDefined(this._onPrem)) {
        throw new Error('No on_prem value found on product setup status')
      }

      this.environment.logger.info({
        message: 'onPrem status determined',
        requestId: 'startup',
        metadata: { onPrem: this._onPrem }
      })
    } catch (err) {
      this._onPrem = false

      this.environment.logger.error({
        message: 'Failed to determine onPrem status, defaulting to false',
        requestId: 'startup',
        metadata: { error: getExceptionMessage(err) }
      })
    }

    return this._onPrem
  }
}
