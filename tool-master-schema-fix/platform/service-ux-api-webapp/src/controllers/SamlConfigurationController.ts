import { getExceptionMessage } from '@/library-common-resources/errors/exceptions'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'
import type {
  CreateIdentityProviderPayload,
  ImportMetadataFilePayload,
  ImportMetadataResult,
  ImportMetadataUrlPayload,
  SamlConfiguration,
  SamlIdentityProvider,
  UpdateIdentityProviderPayload,
  UpdateSpConfigurationPayload
} from '@/src/types/saml'

/**
 * Controller for SAML administration endpoints.
 * All methods require authentication (enforced by middleware on the routes).
 */
export class SamlConfigurationController extends BaseEnvironment {
  /**
   * Returns the full SAML configuration.
   */
  async getConfiguration(
    requestId?: string,
    userId?: string
  ): Promise<SamlConfiguration> {
    return this.environment.samlConfigurationService.getConfiguration(
      requestId,
      userId
    )
  }

  /**
   * Updates SAML-specific SP settings.
   */
  async updateSpConfiguration(
    payload: UpdateSpConfigurationPayload,
    requestId?: string,
    userId?: string
  ): Promise<{ message: string }> {
    await this.environment.samlConfigurationService.updateSpConfiguration(
      payload,
      requestId,
      userId
    )

    return { message: 'SP configuration updated' }
  }

  /**
   * Regenerates and returns the SP metadata XML.
   */
  async regenerateSpMetadata(): Promise<string> {
    return this.environment.samlService.generateSpMetadata()
  }

  /**
   * Lists all identity providers.
   */
  async listIdentityProviders(
    requestId?: string,
    userId?: string
  ): Promise<SamlIdentityProvider[]> {
    return this.environment.samlConfigurationService.listIdentityProviders(
      requestId,
      userId
    )
  }

  /**
   * Creates a new identity provider.
   */
  async createIdentityProvider(
    payload: CreateIdentityProviderPayload,
    requestId?: string,
    userId?: string
  ): Promise<SamlIdentityProvider> {
    return this.environment.samlConfigurationService.createIdentityProvider(
      payload,
      requestId,
      userId
    )
  }

  /**
   * Gets a single identity provider.
   */
  async getIdentityProvider(
    id: string,
    requestId?: string,
    userId?: string
  ): Promise<SamlIdentityProvider> {
    return this.environment.samlConfigurationService.getIdentityProvider(
      id,
      requestId,
      userId
    )
  }

  /**
   * Updates an identity provider.
   */
  async updateIdentityProvider(
    id: string,
    payload: UpdateIdentityProviderPayload,
    requestId?: string,
    userId?: string
  ): Promise<SamlIdentityProvider> {
    return this.environment.samlConfigurationService.updateIdentityProvider(
      id,
      payload,
      requestId,
      userId
    )
  }

  /**
   * Deletes an identity provider.
   */
  async deleteIdentityProvider(
    id: string,
    requestId?: string,
    userId?: string
  ): Promise<{ message: string }> {
    await this.environment.samlConfigurationService.deleteIdentityProvider(
      id,
      requestId,
      userId
    )

    return { message: 'Identity provider deleted' }
  }

  /**
   * Imports an IdP from a metadata URL (parse only, does not save).
   */
  async importMetadataFromUrl(
    payload: ImportMetadataUrlPayload
  ): Promise<ImportMetadataResult> {
    try {
      return await this.environment.samlConfigurationService.importMetadataFromUrl(
        payload
      )
    } catch (error) {
      this.logger.error({
        message: 'Failed to import SAML metadata from URL',
        error: getExceptionMessage(error)
      })
      throw error
    }
  }

  /**
   * Imports an IdP from raw metadata XML (parse only, does not save).
   */
  async importMetadataFromFile(
    payload: ImportMetadataFilePayload
  ): Promise<ImportMetadataResult> {
    try {
      return await this.environment.samlConfigurationService.importMetadataFromFile(
        payload
      )
    } catch (error) {
      this.logger.error({
        message: 'Failed to import SAML metadata from file',
        error: getExceptionMessage(error)
      })
      throw error
    }
  }
}
