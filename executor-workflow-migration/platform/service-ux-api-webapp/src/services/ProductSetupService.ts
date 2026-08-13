import { getExceptionMessage } from '@/library-common-resources/errors/exceptions'
import type { Nullable } from '@/library-common-resources/types/helpers'
import type { ProductSetupDomain } from '@/library-common-resources/validators/domains/ProductSetup'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { appConfig } from '@/src/config'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'
import { isDefined } from '@/src/lib/isDefined'
import { logger } from '@/src/lib/logger'

/**
 * Service to get product setup related data.
 */
export class ProductSetupService extends BaseEnvironment {
  private _onPrem: Nullable<boolean> = null
  private _bootstrapCompleted: Nullable<boolean> = null
  private readonly ADMIN_EMAIL_KEY = 'es-admin-email'

  /**
   * Get admin email from AKV with fallback to 'sa@ailevate.com'
   */
  async getAdminEmailFromAKV(requestId?: string): Promise<string> {
    try {
      const akvResponse = await this.environment.dataService.getKeyValue(
        this.ADMIN_EMAIL_KEY,
        requestId
      )
      return akvResponse.value
    } catch (error) {
      logger.warn('Failed to retrieve admin email from AKV', {
        metadata: { requestId, error: getExceptionMessage(error) }
      })
      // Return fallback email
      return 'sa@ailevate.com'
    }
  }

  /**
   * Store admin email in AKV
   * Non-critical operation - logs warning on failure but doesn't throw
   */
  async storeAdminEmailInAKV(email: string, requestId?: string): Promise<void> {
    try {
      await this.environment.dataService.setKeyValue(
        this.ADMIN_EMAIL_KEY,
        email,
        requestId
      )
      logger.info('Stored admin email in AKV', {
        metadata: { email, requestId }
      })
    } catch (error) {
      logger.warn('Failed to store admin email in AKV (non-critical)', {
        metadata: { email, requestId, error: getExceptionMessage(error) }
      })
    }
  }

  async config(
    requestId?: string
  ): Promise<ProductSetupDomain.ProductSetupConfigResponse> {
    // Check if bootstrap is completed
    const statusResponse = await this.status(requestId)

    // If bootstrap is not completed, return empty config object
    if (statusResponse.bootstrap_status !== 'complete') {
      return {
        source: '',
        secret_version: undefined,
        admin_email: null,
        config: {
          hosts: [],
          basic_user: '',
          ca_certs: '',
          verify_certs: false,
          request_timeout: 0
        }
      }
    }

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
   * Initializes the bootstrap completed status check on service startup.
   * This check is to set variable after a server restart.
   */
  async initBootstrapCompletedCheck(): Promise<void> {
    try {
      const response = await this.status('system')
      // This check is done to not cause an unnecessary
      // in-memory user after a server restart
      if (response.bootstrap_status === 'complete') {
        this._bootstrapCompleted = true
      }
    } catch (error) {
      logger.error({
        message: 'Failed to initialize bootstrap completed status check',
        requestId: 'system',
        metadata: {
          error: getExceptionMessage(error)
        }
      })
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

      this.environment.logger.info({
        message: `ProductSetupService.isOnPrem; returning fresh response`,
        metadata: { response }
      })

      this._onPrem = response.on_prem

      this.environment.logger.info({
        message: 'onPrem status determined',
        requestId: 'startup',
        metadata: { onPrem: this._onPrem }
      })
    } catch (err) {
      this._onPrem = null

      this.environment.logger.error({
        message: 'Failed to determine onPrem status',
        requestId: 'startup',
        metadata: { error: getExceptionMessage(err) }
      })
    }

    this.environment.logger.info({
      message: `ProductSetupService.isOnPrem; final this._onPrem`,
      metadata: {
        onPrem: this._onPrem
      }
    })

    return this._onPrem ?? false
  }

  /**
   * Returns true if the on-premise setup has been completed.
   */
  async isBootstrapCompleted(): Promise<boolean> {
    if (isDefined(this._bootstrapCompleted)) {
      return this._bootstrapCompleted
    }

    try {
      const response = await this.status('system')

      if (response.bootstrap_status === 'complete') {
        this._bootstrapCompleted = true

        // create admin user in new elasticsearch once bootstrap is complete
        const email = await this.getAdminEmailFromAKV('system')

        // only create user if the user already doesn't exist in DB.  This is a way
        // to create user in ES after bootstrap is completed automatically without
        // FE calling it manually

        const existingUser = await this.environment.userService.find(email)
        const isOnPrem = await this.isOnPrem()

        if (!existingUser && isOnPrem) {
          const userData: UserDomain.UserCreateRequest = {
            user: {
              email: email,
              name: email.split('@')[0],
              active: true,
              createdAt: new Date().toISOString(),
              lastSignIn: new Date().toISOString(),
              authTypes: ['MAGICLINK'] as const,
              roles: ['role_admin'],
              groups: []
            }
          }
          await this.environment.userService.create_update(userData)
        }
      }

      this.environment.logger.info({
        message: 'bootstrapCompleted status determined',
        requestId: 'startup',
        metadata: { bootstrapCompleted: this._bootstrapCompleted }
      })
    } catch (err) {
      this.environment.logger.error({
        message:
          'Failed to determine bootstrapCompleted status, defaulting to false',
        requestId: 'startup',
        metadata: { error: getExceptionMessage(err) }
      })
    }

    return this._bootstrapCompleted ?? false
  }

  /**
   * Returns true if the user is in onboarding flow (bootstrap not complete or onboarding steps not complete).
   */
  async isInOnboardingFlow(requestId?: string): Promise<boolean> {
    try {
      // If bootstrap is completed, check if onboarding steps are completed
      const isOnboardingCompleted =
        await this.environment.onboardingManager.isOnboardingCompleted(
          undefined,
          requestId || 'system'
        )

      return !isOnboardingCompleted
    } catch (err) {
      this.environment.logger.error({
        message:
          'Failed to determine onboarding flow status, defaulting to true',
        requestId: requestId || 'system',
        metadata: { error: getExceptionMessage(err) }
      })

      // Default to false (in onboarding flow) for safety
      return false
    }
  }

  /**
   * Checks if the database is connected by making a simple API call.
   * Returns true if connected, false otherwise.
   */
  async isDBConnected(): Promise<boolean> {
    try {
      // Attempt to make a simple call to check DB connectivity
      const result = await this.environment.dataService.getDocuments(
        `${this.appConfig.indices.authentication}`
      )

      return true
    } catch (err) {
      // If there's an error, assume DB is not connected
      return false
    }
  }
}
