import { createWebConfig, type WebConfig } from '@/web/environment/config'

/**
 * Small HTTP client wrapper for secrets API endpoints.
 */
export class ApiClient {
  private readonly baseUrl: string

  /**
   * Creates an API client bound to a base URL.
   */
  constructor(baseUrl: string) {
    this.baseUrl = baseUrl
  }

  /**
   * Lists secrets with optional filters.
   */
  async listSecrets(params?: { prefix?: string; search?: string }) {
    const query = new URLSearchParams()
    if (params?.prefix) {
      query.set('prefix', params.prefix)
    }
    if (params?.search) {
      query.set('search', params.search)
    }
    const queryString = query.toString()
    const response = await fetch(
      `${this.baseUrl}/secrets${queryString ? `?${queryString}` : ''}`
    )
    const json = await response.json()

    if (!response.ok) {
      throw new Error(json?.error?.message || 'Failed to list secrets')
    }

    return json.data
  }

  /**
   * Fetches one secret by name.
   */
  async getSecret(name: string) {
    const response = await fetch(
      `${this.baseUrl}/secrets/${encodeURIComponent(name)}`
    )
    const json = await response.json()

    if (!response.ok) {
      throw new Error(json?.error?.message || 'Failed to load secret')
    }

    return json.data
  }

  /**
   * Upserts one secret by name.
   */
  async upsertSecret(
    name: string,
    body: {
      value: string
      contentType?: string
    }
  ) {
    const response = await fetch(
      `${this.baseUrl}/secrets/${encodeURIComponent(name)}`,
      {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(body)
      }
    )
    const json = await response.json()

    if (!response.ok) {
      throw new Error(json?.error?.message || 'Failed to save secret')
    }

    return json.data
  }

  /**
   * Deletes one secret by name.
   */
  async deleteSecret(name: string) {
    const response = await fetch(
      `${this.baseUrl}/secrets/${encodeURIComponent(name)}`,
      {
        method: 'DELETE'
      }
    )
    const json = await response.json()

    if (!response.ok) {
      throw new Error(json?.error?.message || 'Failed to delete secret')
    }

    return json.data
  }
}

/**
 * Web environment dependency container.
 */
export type WebEnvironment = {
  config: WebConfig
  apiClient: ApiClient
}

/**
 * Creates the web environment used by stores and UI.
 */
export function createEnvironment(): WebEnvironment {
  const config = createWebConfig()
  const apiClient = new ApiClient(config.restBaseUrl)

  return {
    config,
    apiClient
  }
}
