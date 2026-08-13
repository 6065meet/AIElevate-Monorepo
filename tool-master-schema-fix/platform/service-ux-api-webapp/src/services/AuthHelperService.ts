import {
  getExceptionMessage,
  ValidationError
} from '@/library-common-resources/errors/exceptions'
import type { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import { LoginDomain } from '@/library-common-resources/validators/domains/Login'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'
import {
  DEFAULT_ENTRA_CONFIG,
  DEFAULT_MAGICLINK_CONFIG,
  DEFAULT_SAML_CONFIG
} from '../constants/AuthConfigs'

type AuthConfigType = 'microsoft' | 'email' | 'saml'
type AuthConfig =
  | LoginDomain.MicrosoftAuthenticationConfig
  | LoginDomain.EmailAuthenticationConfig
  | LoginDomain.SamlAuthenticationConfig

/**
 * Provides authentication-configuration retrieval, validation, and update logic.
 */
export class AuthHelperService extends BaseEnvironment {
  private readonly _defaultConfigByType: Record<AuthConfigType, AuthConfig> = {
    microsoft:
      LoginDomain.validators.MicrosoftAuthenticationConfigSchema.parse(
        DEFAULT_ENTRA_CONFIG
      ),
    email: LoginDomain.validators.EmailAuthenticationConfigSchema.parse(
      DEFAULT_MAGICLINK_CONFIG
    ),
    saml: LoginDomain.validators.SamlAuthenticationConfigSchema.parse(
      DEFAULT_SAML_CONFIG
    )
  }

  /**
   * Public API Methods
   */

  /**
   * Checks if new user signup is enabled for the given authentication type.
   */
  async isSignupAllowed(
    authType: string,
    requestId?: string,
    userId?: string
  ): Promise<boolean> {
    try {
      const authConfig = await this.getConfig(authType, requestId, userId)
      return authConfig?.signup_enabled === true
    } catch (error) {
      this.logger.error({
        message: `Error checking signup allowance for ${authType}`,
        requestId,
        userId,
        error
      })
      return false // Default to not allowing signup if we can't determine
    }
  }

  /**
   * Checks whether newly created users should be activated for the given auth type.
   */
  async isActivateNewAllowed(
    authType: string,
    email: string,
    requestId?: string,
    userId?: string
  ): Promise<boolean> {
    try {
      const authConfig = await this.getConfig(authType, requestId, userId)
      const activateNewAccountEnabled =
        authConfig?.activate_new_account === false

      if (
        activateNewAccountEnabled &&
        // user is not created yet, no there is no role, so we bypass admin check
        this.environment.accessControlService.isEmailDomainAllowed([], email, {
          bypassAdminCheck: true
        })
      ) {
        this.logger.info({
          message: 'New user activation not allowed',
          requestId,
          metadata: { email }
        })
        return false
      }
      return true
    } catch (error) {
      this.logger.error({
        message: `Error checking activation allowance for ${authType}`,
        requestId,
        userId,
        error
      })
      return true
    }
  }

  /**
   * Retrieves an authentication configuration by type and initializes defaults when missing.
   */
  async getConfig(
    type: 'microsoft',
    requestId?: string,
    userId?: string
  ): Promise<LoginDomain.MicrosoftAuthenticationConfig>

  async getConfig(
    type: 'email',
    requestId?: string,
    userId?: string
  ): Promise<LoginDomain.EmailAuthenticationConfig>

  async getConfig(
    type: string,
    requestId?: string,
    userId?: string
  ): Promise<AuthConfig>

  async getConfig(
    type: string,
    requestId?: string,
    userId?: string
  ): Promise<AuthConfig> {
    if (!this._isSupportedAuthType(type)) {
      throw new ValidationError(`Unsupported config type: ${type}`)
    }

    const configType = type
    const defaultBody = this._defaultConfigByType[configType]

    try {
      // This call might throw an error if the document doesn't exist.
      const result = await this.environment.dataService.getDocument(
        this.appConfigEntity.getEsIndex('authentication_configurations'),
        configType
      )

      const normalized = this._flattenProperties(result)

      this.logger.info({
        message: `Found existing ${configType} document`,
        requestId,
        userId
      })

      return this._parseConfig(configType, normalized)
    } catch (error: any) {
      // Check if the error is a 404, indicating the document isn’t present.
      if (error.status === 404) {
        this.logger.info({
          message: `No ${configType} found; creating default`,
          requestId,
          userId
        })
        try {
          // Create a default document if one doesn't exist.
          await this.environment.dataService.createOrUpdateDocument(
            this.appConfigEntity.getEsIndex('authentication_configurations'),
            configType,
            defaultBody
          )

          this.logger.info({
            message: `Created default ${configType} document`,
            requestId,
            userId
          })

          // Retrieve the newly created document.
          const result = await this.environment.dataService.getDocument(
            this.appConfigEntity.getEsIndex('authentication_configurations'),
            configType
          )

          const normalized = this._flattenProperties(result)

          return this._parseConfig(configType, normalized)
        } catch (createError: unknown) {
          const errorMessage = getExceptionMessage(createError)

          this.logger.error({
            message: `Failed to create default ${configType} doc`,
            requestId,
            userId,
            error: errorMessage
          })

          throw new Error(
            `Could not initialize default ${configType} config: ${errorMessage}`
          )
        }
      } else {
        // Any other error type is unexpected and causes a 500 error.
        const errorMessage = getExceptionMessage(error)

        this.logger.error({
          message: `Error fetching ${configType}`,
          requestId,
          userId,
          error
        })

        throw new Error(
          `Failed to retrieve ${configType} config: ${errorMessage}`
        )
      }
    }
  }

  /**
   * Updates an authentication configuration with cross-method consistency validations.
   */
  async updateConfig(
    type: string,
    requestBody: LoginDomain.AuthenticationConfigurationUpdateRequest,
    requestId?: string,
    userId?: string
  ): Promise<CommonDomain.ServiceAiDataCreateOrUpdateResponse> {
    // Fetch auth documents once for all validations
    const response = await this.environment.dataService.getDocuments(
      this.appConfigEntity.getEsIndex('authentication_configurations'),
      undefined,
      requestId,
      userId
    )
    const docs = response.docs ?? []

    // Validate auto_login conflicts
    if (requestBody.auto_login) {
      const hasAutoLoginConflict = docs.some((doc: any) => {
        const source = doc._source ?? doc
        const docId = source.id || doc._id
        return docId !== type && source.auto_login === true
      })

      if (hasAutoLoginConflict) {
        throw new ValidationError(
          'Auto login is already turned on for another method. Please turn it off before enabling it for this method.'
        )
      }
    }

    // Validate that at least one auth method remains active
    if (requestBody.active === false) {
      const hasOtherActiveMethod = docs.some((doc: any) => {
        const source = doc._source ?? doc
        const docId = source.id || doc._id
        return docId !== type && source.active === true
      })

      if (!hasOtherActiveMethod) {
        throw new ValidationError(
          'Cannot deactivate this authentication method. At least one authentication method must remain active.'
        )
      }
    }

    const result = await this.environment.dataService.createOrUpdateDocument(
      this.appConfigEntity.getEsIndex('authentication_configurations'),
      type,
      requestBody
    )

    this.logger.info({
      message: `Updated ${type} configuration document`,
      requestId,
      userId
    })

    return result
  }

  /**
   * Validates that the request body contains only keys that are defined in the current configuration.
   */
  async validateRequestKeys(
    reqBody: Record<string, unknown>,
    type: string
  ): Promise<void> {
    const schema =
      type === 'email'
        ? LoginDomain.validators.EmailAuthenticationConfigPutSchema
        : type === 'microsoft'
          ? LoginDomain.validators.MicrosoftAuthenticationConfigPutSchema
          : type === 'saml'
            ? LoginDomain.validators.SamlAuthenticationConfigPutSchema
            : null

    if (!schema) {
      throw new ValidationError(`Unknown config type: ${type}`)
    }

    const result = schema.safeParse(reqBody)
    if (!result.success) {
      const issues = result.error.issues
        .map(e => `${e.path.join('.') || '(root)'}: ${e.message}`)
        .join('; ')
      throw new ValidationError(`Validation failed: ${issues}`)
    }
  }

  /**
   * Protected Utility Methods
   */

  /**
   * Private Implementation
   */

  /**
   * Flattens the properties.
   */
  private _flattenProperties(result: unknown): Record<string, unknown> {
    const value = this._toRecord(result)
    const properties = this._toRecord(value.properties)

    if (Object.keys(properties).length > 0) {
      const flattened = {
        ...value,
        ...properties
      }

      delete flattened.properties
      delete flattened.id

      return flattened
    }

    const resultWithoutId = { ...value }
    delete resultWithoutId.id

    return resultWithoutId
  }

  private _parseConfig(
    type: AuthConfigType,
    value: Record<string, unknown>
  ): AuthConfig {
    if (type === 'email') {
      return LoginDomain.validators.EmailAuthenticationConfigSchema.parse(value)
    }

    if (type === 'saml') {
      return LoginDomain.validators.SamlAuthenticationConfigSchema.parse(value)
    }

    return LoginDomain.validators.MicrosoftAuthenticationConfigSchema.parse(
      value
    )
  }

  /**
   * Validates whether the provided auth type is supported.
   */
  private _isSupportedAuthType(type: string): type is AuthConfigType {
    return type === 'microsoft' || type === 'email' || type === 'saml'
  }

  /**
   * Converts unknown values into a plain record for safe property access.
   */
  private _toRecord(value: unknown): Record<string, unknown> {
    const result: Record<string, unknown> = {}

    if (!value || typeof value !== 'object') {
      return result
    }

    for (const [key, keyValue] of Object.entries(value)) {
      result[key] = keyValue
    }

    return result
  }
}
