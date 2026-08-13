import { ValidationError } from '@/library-common-resources/errors/exceptions'
import type { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import type { LoginDomain } from '@/library-common-resources/validators/domains/Login'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'
import {
  DEFAULT_ENTRA_CONFIG,
  DEFAULT_MAGICLINK_CONFIG
} from '../constants/AuthConfigs'
import {
  type EmailConfig,
  EmailConfigPutSchema,
  type MicrosoftEntraConfig,
  MicrosoftEntraConfigPutSchema
} from '../schemas/auth'

export class AuthHelperService extends BaseEnvironment {
  /**
   * Checks if new user signup is enabled for the given authentication type
   * @param authType - The authentication type ('microsoft' or 'email')
   * @param requestId - Optional request tracing ID
   * @param userId - Optional ID of the user making the request
   * @returns A boolean indicating whether signup is enabled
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
        this.environment.accessControlService.isEmailDomainAllowed(email)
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

  async getConfig(
    type: string,
    requestId?: string,
    userId?: string
  ): Promise<any> {
    let result = null

    let defaultBody: any

    if (type === 'microsoft') {
      defaultBody = DEFAULT_ENTRA_CONFIG
    } else if (type === 'email') {
      defaultBody = DEFAULT_MAGICLINK_CONFIG
    } else {
      throw new Error(`Unsupported config type: ${type}`)
    }

    try {
      // This call might throw an error if the document doesn't exist.
      result = await this.environment.dataService.getDocument(
        this.appConfigEntity.getEsIndex('authentication_configurations'),
        type
      )
      result = this.flattenProperties(result) as
        | MicrosoftEntraConfig
        | EmailConfig
      this.logger.info({
        message: `Found existing ${type} document`,
        requestId,
        userId
      })
    } catch (error: any) {
      // Check if the error is a 404, indicating the document isn’t present.
      if (error.status === 404) {
        this.logger.info({
          message: `No ${type} found; creating default`,
          requestId,
          userId
        })
        try {
          // Create a default document if one doesn't exist.
          await this.environment.dataService.createOrUpdateDocument(
            this.appConfigEntity.getEsIndex('authentication_configurations'),
            type,
            defaultBody
          )
          this.logger.info({
            message: `Created default ${type} document`,
            requestId,
            userId
          })
          // Retrieve the newly created document.
          result = await this.environment.dataService.getDocument(
            this.appConfigEntity.getEsIndex('authentication_configurations'),
            type
          )
          result = this.flattenProperties(result) as
            | MicrosoftEntraConfig
            | EmailConfig
        } catch (createError: unknown) {
          const error = createError as Error
          this.logger.error({
            message: `Failed to create default ${type} doc`,
            requestId,
            userId,
            error: error.message
          })
          throw new Error(
            `Could not initialize default ${type} config: ${error.message}`
          )
        }
      } else {
        // Any other error type is unexpected and causes a 500 error.
        this.logger.error({
          message: `Error fetching ${type}`,
          requestId,
          userId,
          error
        })
        throw new Error(`Failed to retrieve ${type} config: ${error.message}`)
      }
    }

    // Return the configuration document (either found or newly created).
    return result
  }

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
   * Flattens the properties.
   */
  private flattenProperties(result: any): any {
    if (result?.properties) {
      return {
        ...result,
        ...result.properties,
        properties: undefined,
        id: undefined
      }
    }
    // Remove id field if present
    const { id, ...resultWithoutId } = result || {}
    return result?.id ? resultWithoutId : result
  }

  /**
   * Validates that the request body contains only keys that are defined in the current configuration
   * @param reqBody - The request body to validate
   * @param type - The type of configuration
   * @throws ValidationError if there are invalid keys in the request body
   */
  async validateRequestKeys(
    reqBody: Record<string, unknown>,
    type: string
  ): Promise<void> {
    const schema =
      type === 'email'
        ? EmailConfigPutSchema
        : type === 'microsoft'
          ? MicrosoftEntraConfigPutSchema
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
}
