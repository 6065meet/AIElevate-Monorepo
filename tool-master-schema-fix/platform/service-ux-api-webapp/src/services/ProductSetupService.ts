import { AkvKey } from '@/library-common-resources/constants'
import {
  getExceptionMessage,
  getExceptionName,
  NotFoundError,
  ServiceUnavailableError,
  ValidationError
} from '@/library-common-resources/errors/exceptions'
import { isDefined } from '@/library-common-resources/utils/predicates'
import { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import type { ProductSetupDomain } from '@/library-common-resources/validators/domains/ProductSetup'
import { UserDomain } from '@/library-common-resources/validators/domains/User'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'
import { logger } from '@/src/lib/logger'

/**
 * Service to get product setup related data.
 */
export class ProductSetupService extends BaseEnvironment {
  private static readonly missingConfigCodes = new Set(['config_incomplete'])

  /**
   * Get admin email from AKV.
   * Returns null when key is missing/empty so onboarding UI can collect it on fresh platforms.
   * Throws explicit 503 only when AKV is unreadable.
   */
  async getAdminEmailFromAKV(requestId?: string): Promise<string | null> {
    try {
      const akvResponse = await this.environment.dataService.getKeyValue(
        AkvKey.EsAdminEmail,
        requestId
      )

      const adminEmail = akvResponse.value?.trim().toLowerCase()
      return adminEmail || null
    } catch (error) {
      if (this._isMissingAkvSecretError(error)) {
        return null
      }

      if (error instanceof ServiceUnavailableError) {
        throw error
      }

      logger.error({
        message: 'Failed to retrieve required admin email from AKV',
        metadata: { requestId, error: getExceptionMessage(error) }
      })

      throw new ServiceUnavailableError(
        'Required AKV key es-admin-email is unavailable',
        {
          status:
            CommonDomain.validators.RouteErrorStatusSchema.enum
              .es_admin_email_missing
        }
      )
    }
  }

  /**
   * Get admin email from AKV and throw explicit 503 when missing/unreadable.
   */
  async getRequiredAdminEmailFromAKV(requestId?: string): Promise<string> {
    const adminEmail = await this.getAdminEmailFromAKV(requestId)

    if (!adminEmail) {
      throw new ServiceUnavailableError(
        'Required AKV key es-admin-email is missing',
        {
          status:
            CommonDomain.validators.RouteErrorStatusSchema.enum
              .es_admin_email_missing
        }
      )
    }

    return adminEmail
  }

  /**
   * Get the current number of users using the paginated users endpoint source of truth.
   */
  async getUsersCount(requestId?: string, userId?: string): Promise<number> {
    const params = UserDomain.validators.UserGetOffsetParamsSchema.parse({})

    const users = await this.environment.userController.getUsers(params, {
      requestId,
      userId
    })

    if (users.metadata.pagination?.type !== 'offset') {
      return users.data.length
    }

    return users.metadata.pagination.total
  }

  /**
   * Store admin email in AKV
   * Throws explicit 503 when the write fails.
   */
  async storeAdminEmailInAKV(email: string, requestId?: string): Promise<void> {
    const normalizedEmail = email.trim().toLowerCase()
    let existingEmail: string | undefined

    try {
      const akvResponse = await this.environment.dataService.getKeyValue(
        AkvKey.EsAdminEmail,
        requestId
      )

      existingEmail = akvResponse.value?.trim().toLowerCase()
    } catch (error) {
      if (this._isMissingAkvSecretError(error)) {
        existingEmail = undefined
      } else {
        logger.error({
          message: 'Failed to read admin email from AKV before storing',
          metadata: { requestId, error: getExceptionMessage(error) }
        })

        throw new ServiceUnavailableError(
          'Failed to read AKV key es-admin-email',
          {
            status:
              CommonDomain.validators.RouteErrorStatusSchema.enum
                .es_admin_email_missing
          }
        )
      }
    }

    const hasValidExistingEmail =
      isDefined(existingEmail) &&
      CommonDomain.validators.ValidEmailSchema.safeParse(existingEmail).success

    if (hasValidExistingEmail) {
      logger.warn({
        message: 'Refusing to overwrite existing admin email in AKV',
        metadata: { requestId, existingEmail }
      })

      throw new ValidationError(
        'Admin email is already configured and cannot be overwritten'
      )
    }

    try {
      await this.environment.dataService.setKeyValue(
        AkvKey.EsAdminEmail,
        normalizedEmail,
        requestId
      )

      logger.info({
        message: 'Stored admin email in AKV',
        metadata: { email: normalizedEmail, requestId }
      })
    } catch (error) {
      logger.error({
        message: 'Failed to store admin email in AKV',
        metadata: { email, requestId, error: getExceptionMessage(error) }
      })

      throw new ServiceUnavailableError(
        'Failed to store AKV key es-admin-email',
        {
          status:
            CommonDomain.validators.RouteErrorStatusSchema.enum
              .es_admin_email_missing
        }
      )
    }
  }

  /**
   * Ensures an admin user exists in DB using the AKV-configured admin email.
   * If user already exists, this is a no-op.
   */
  async ensureAdminUserInDBFromAKV(
    providedEmail: string,
    requestId?: string
  ): Promise<void> {
    const normalizedProvidedEmail = providedEmail.trim().toLowerCase()
    const email = await this.getRequiredAdminEmailFromAKV(requestId)

    if (normalizedProvidedEmail !== email) {
      logger.warn({
        message: 'Provided admin email does not match AKV-configured email',
        metadata: {
          requestId,
          providedEmail: normalizedProvidedEmail,
          akvEmail: email
        }
      })

      throw new ValidationError(
        'Provided admin email does not match the configured admin email'
      )
    }
  }

  /**
   * Retrieves current product setup configuration from the gateway.
   */
  async config(
    requestId?: string
  ): Promise<ProductSetupDomain.ProductSetupConfigResponse> {
    const url = `${this.appConfig.apiGatewayUrl}/data/api/v1/product-setup/config`
    try {
      const response = await this.environment.fetchClient.get(url)

      return response.data
    } catch (error) {
      if (this._isMissingProductSetupConfigError(error)) {
        logger.warn({
          message:
            'Stored product setup configuration is incomplete, returning empty setup config',
          requestId,
          metadata: {
            error: getExceptionMessage(error),
            code_error: this._getUpstreamConfigCodeError(error)
          }
        })
        return this._buildMissingConfigResponse()
      }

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

  /**
   * Applies product setup configuration through the gateway.
   */
  async configApply(
    body: ProductSetupDomain.ProductSetupGatewayRequest,
    requestId?: string
  ): Promise<ProductSetupDomain.ProductSetupResponse> {
    const url = `${this.appConfig.apiGatewayUrl}/data/api/v1/product-setup/config/apply`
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

  /**
   * Tests product setup configuration through the gateway without persisting it.
   */
  async configTest(
    body: ProductSetupDomain.ProductSetupGatewayRequest,
    requestId?: string
  ): Promise<ProductSetupDomain.ProductSetupResponse> {
    const url = `${this.appConfig.apiGatewayUrl}/data/api/v1/product-setup/config/test`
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

  /**
   * Retrieves product setup status from the gateway and enriches it with AKV admin email.
   */
  async status(
    requestId?: string
  ): Promise<ProductSetupDomain.ProductSetupStatusResponse> {
    const url = `${this.appConfig.apiGatewayUrl}/data/api/v1/product-setup/status`
    try {
      const response = await this.environment.fetchClient.get(url)
      const adminEmail = await this.getAdminEmailFromAKV(requestId)

      return {
        ...response.data,
        admin_email: adminEmail
      }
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
   * Returns true if the setup has been completed.
   */
  async isBootstrapCompleted(): Promise<boolean> {
    try {
      const response = await this.status('system')

      if (
        response.bootstrap_status === 'complete' &&
        response.elastic_connected === true
      ) {
        // Create admin user after bootstrap using AKV email if missing in DB.
        const email = await this.getAdminEmailFromAKV('system')
        if (!email) {
          return false
        }
        await this.ensureAdminUserInDBFromAKV(email, 'system')

        return true
      }
    } catch (err) {
      this.environment.logger.error({
        message:
          'Failed to determine bootstrapCompleted status, defaulting to false',
        requestId: 'startup',
        metadata: { error: getExceptionMessage(err) }
      })
    }

    return false
  }

  /**
   * Checks if the database is connected by making a simple API call.
   * Returns true if connected, false otherwise.
   */
  async isDBConnected(): Promise<boolean> {
    try {
      // Attempt to make a simple call to check DB connectivity
      const _ = await this.environment.dataService.getDocuments(
        this.appConfigEntity.getEsIndex('authentication_configurations')
      )

      return true
    } catch (err) {
      // If there's an error, assume DB is not connected
      return false
    }
  }

  /**
   * Returns whether the platform needs onboarding before the main app can be shown.
   * Checks both ES connectivity and admin email configuration without leaking
   * sensitive infrastructure details.
   */
  async needsOnboarding(requestId?: string): Promise<boolean> {
    const dbConnected = await this.isDBConnected()

    if (!dbConnected) {
      return true
    }

    const adminEmail = await this.getAdminEmailFromAKV(requestId)

    if (!adminEmail) {
      return true
    }

    if (
      !CommonDomain.validators.ValidEmailSchema.safeParse(adminEmail).success
    ) {
      return true
    }

    // Also verify bootstrap completed successfully.
    const status = await this.status(requestId)

    return (
      status.bootstrap_status !== 'complete' ||
      status.elastic_connected !== true
    )
  }

  /**
   * Returns whether this platform is managed by Ailevate as a SaaS product.
   * Detected by checking if the es-url AKV value contains "ailevate".
   */
  async isSaasManaged(
    requestId?: string,
    forceSaas?: boolean
  ): Promise<boolean> {
    if (forceSaas) {
      return true
    }

    try {
      const response = await this.environment.dataService.getKeyValue(
        AkvKey.EsUrl,
        requestId
      )

      return (
        typeof response.value === 'string' &&
        response.value.toLowerCase().includes('ailevate')
      )
    } catch {
      return false
    }
  }

  /**
   * Triggers bootstrap for a SaaS-managed platform using ES credentials
   * already stored in AKV / the gateway. No user-provided credentials needed.
   */
  async bootstrapSaas(
    requestId?: string
  ): Promise<ProductSetupDomain.ProductSetupResponse> {
    const [currentConfig, adminEmail, esUser, esPassword] = await Promise.all([
      this.config(requestId),
      this.getRequiredAdminEmailFromAKV(requestId),
      this._getAkvSecret(AkvKey.EsUser, requestId),
      this._getAkvSecret(AkvKey.EsPassword, requestId)
    ])

    const body: ProductSetupDomain.ProductSetupGatewayRequest = {
      config: {
        host: currentConfig.config?.host ?? '',
        basic_user: esUser ?? currentConfig.config?.basic_user ?? '',
        basic_pass: esPassword ?? '',
        ca_certs: currentConfig.config?.ca_certs ?? '',
        request_timeout: currentConfig.config?.request_timeout ?? 30
      },
      admin_email: adminEmail
    }

    return await this.configApply(body, requestId)
  }

  /**
   * Reads a single AKV secret value or returns null when not found.
   */
  private async _getAkvSecret(
    key: AkvKey,
    requestId?: string
  ): Promise<string | null> {
    try {
      const response = await this.environment.dataService.getKeyValue(
        key,
        requestId
      )
      return response.value?.trim() || null
    } catch {
      return null
    }
  }

  /**
   * Treats a missing AKV key as absent setup data instead of infrastructure failure.
   */
  private _isMissingAkvSecretError(error: unknown): boolean {
    return (
      error instanceof NotFoundError ||
      getExceptionName(error) === 'NotFoundError'
    )
  }

  /**
   * Detects setup-specific upstream validation errors that the UI can recover from.
   */
  private _isMissingProductSetupConfigError(
    error: unknown
  ): error is ValidationError {
    if (!(error instanceof ValidationError)) {
      return false
    }

    const codeError = this._getUpstreamConfigCodeError(error)

    return (
      codeError !== null &&
      ProductSetupService.missingConfigCodes.has(codeError)
    )
  }

  /**
   * Reads the service-ai-data setup error code from the BFF validation envelope.
   */
  private _getUpstreamConfigCodeError(error: ValidationError): string | null {
    const upstreamPayload = error.meta?.upstreamPayload
    if (!upstreamPayload) {
      return null
    }

    try {
      const payload = JSON.parse(upstreamPayload) as {
        detail?: { code_error?: unknown }
      }
      return typeof payload.detail?.code_error === 'string'
        ? payload.detail.code_error
        : null
    } catch {
      return null
    }
  }

  /**
   * Keeps onboarding reads resilient while `service-ai-data` is not configured yet.
   */
  private _buildMissingConfigResponse(): ProductSetupDomain.ProductSetupConfigResponse {
    return {
      source: 'missing',
      admin_email: '',
      config: {}
    }
  }
}
