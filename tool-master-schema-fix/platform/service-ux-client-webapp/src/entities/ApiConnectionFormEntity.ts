/**
 * Encapsulates an Athena API connection config as seen from the backend and provides
 * the form values the API-connection form needs.
 *
 * Extracts baseUrl and clientId (non-secret) from the stored API connection config.
 * clientSecret is never pre-populated — it is server-side sensitive data, like SQL password.
 */
export class ApiConnectionFormEntity {
  private readonly _baseUrl: string
  private readonly _clientId: string

  constructor(config: {
    url?: string
    auth?: { type: string; client_id?: string }
  }) {
    this._baseUrl = config.url ?? ''
    this._clientId =
      config.auth?.type === 'oauth2_client_credentials'
        ? (config.auth.client_id ?? '')
        : ''
  }

  /**
   * Values ready to pass directly to `FormStore.resetTo()`.
   * clientSecret is always empty — server-side secret, never pre-populated.
   */
  get formValues(): {
    baseUrl: string
    clientId: string
    clientSecret: string
  } {
    return {
      baseUrl: this._baseUrl,
      clientId: this._clientId,
      clientSecret: ''
    }
  }
}
