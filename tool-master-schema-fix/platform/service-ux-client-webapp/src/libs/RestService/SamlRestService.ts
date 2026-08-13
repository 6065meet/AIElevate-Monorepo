import type { Schemas } from '@/library-common-resources/schemas'
import { Endpoint } from '@/src/types/endpoints'
import RestServiceBase from './RestServiceBase'

export interface SamlConfigurationResponse {
  active: boolean
  signup_enabled: boolean
  activate_new_account: boolean
  auto_login: boolean
  name: string
  sortId: number
  profiles: Schemas.Profile[]
  default_role_id: string
  sign_outgoing_requests: boolean
  sp_entity_id: string
  sp_public_certificate: string | null
  server_url: string
  acs_url: string
  metadata_url: string
  identity_providers: Schemas.SamlIdentityProvider[]
}

export interface ImportMetadataResult {
  entity_id: string
  sso_url: string
  slo_url: string | null
  certificate: string
}

export interface UpdateSpConfigurationPayload {
  active?: boolean
  signup_enabled?: boolean
  activate_new_account?: boolean
  auto_login?: boolean
  profiles?: Schemas.Profile[]
  default_role_id?: string
  sign_outgoing_requests?: boolean
  sp_entity_id?: string
}

/** Payload sent to start a SAML connection test. */
export interface SamlTestConnectionPayload {
  entity_id: string
  sso_url: string
  certificate: string
  slo_url?: string | null
}

/** Response from the SAML test status poll endpoint. */
export interface SamlTestStatusResponse {
  status: 'pending' | 'success' | 'error'
  message?: string
  loginEmail?: string
}

export interface SamlTestStartResponse {
  redirectUrl: string
  testId: string
}

export default class SamlRestService extends RestServiceBase {
  async getSamlConfiguration(): Promise<SamlConfigurationResponse> {
    return this._getJSON(Endpoint.SAML_CONFIGURATION)
  }

  async updateSpConfiguration(
    payload: UpdateSpConfigurationPayload
  ): Promise<void> {
    return this._putJSON(Endpoint.SAML_CONFIGURATION, payload)
  }

  async getIdentityProviders(): Promise<Schemas.SamlIdentityProvider[]> {
    return this._getJSON(Endpoint.SAML_IDENTITY_PROVIDERS)
  }

  async getIdentityProvider(id: string): Promise<Schemas.SamlIdentityProvider> {
    return this._getJSON(Endpoint.SAML_IDENTITY_PROVIDER, { id })
  }

  async createIdentityProvider(
    payload: Record<string, unknown>
  ): Promise<Schemas.SamlIdentityProvider> {
    return this._postJSON(Endpoint.SAML_IDENTITY_PROVIDERS, payload)
  }

  async updateIdentityProvider(
    id: string,
    payload: Record<string, unknown>
  ): Promise<Schemas.SamlIdentityProvider> {
    return this._putJSON(Endpoint.SAML_IDENTITY_PROVIDER, payload, { id })
  }

  async deleteIdentityProvider(id: string): Promise<void> {
    return this._deleteJSON(Endpoint.SAML_IDENTITY_PROVIDER, { id })
  }

  async importMetadataFromUrl(
    metadataUrl: string
  ): Promise<ImportMetadataResult> {
    return this._postJSON(Endpoint.SAML_IMPORT_METADATA_URL, {
      metadata_url: metadataUrl
    })
  }

  async importMetadataFromFile(
    metadataXml: string
  ): Promise<ImportMetadataResult> {
    return this._postJSON(Endpoint.SAML_IMPORT_METADATA_FILE, {
      metadata_xml: metadataXml
    })
  }

  /** Posts an unsaved IdP config to start a connection test. Returns the AuthnRequest redirect URL. */
  async startSamlTest(
    payload: SamlTestConnectionPayload
  ): Promise<SamlTestStartResponse> {
    return this._postJSON(Endpoint.SAML_TEST_START, payload)
  }

  /** Polls the status of an in-flight SAML connection test. */
  async getSamlTestStatus(testId: string): Promise<SamlTestStatusResponse> {
    return this._getJSON(
      Endpoint.SAML_TEST_STATUS,
      undefined,
      undefined,
      new URLSearchParams({ testId })
    )
  }

  /** Clears the SAML test result from the session after consumption. */
  async clearSamlTestResult(testId: string): Promise<void> {
    return this._postJSON(Endpoint.SAML_TEST_CLEAR, { testId })
  }
}
