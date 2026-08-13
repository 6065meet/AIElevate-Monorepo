import type { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'
import { ATHENA_OAUTH_SCOPES } from '@/src/constants/athenaOauthScopes'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'

type ConnectionConfigRecord = Record<string, any>

// Maximum connection IDs per batch-get request. Must stay <= the connection
// manager's per-request cap so a single query can never silently truncate;
// larger sets are split across multiple requests and aggregated.
const CONNECTION_BATCH_GET_LIMIT = 1000

function isAthenaEndpoint(value: unknown): boolean {
  if (typeof value !== 'string') {
    return false
  }

  try {
    const hostname = new URL(value).hostname.toLowerCase()
    return (
      hostname === 'athenahealth.com' || hostname.endsWith('.athenahealth.com')
    )
  } catch {
    return false
  }
}

/**
 * Applies the middleware-owned scope policy to Athena OAuth2 connections.
 * Athena is identified from its API or token endpoint so this also covers the
 * generic connection test/update routes, which do not carry an EHR vendor ID.
 */
function withCanonicalAthenaOauthScopes(
  connectionData: ConnectionDomain.ConnectionCreateRequest
): ConnectionDomain.ConnectionCreateRequest
function withCanonicalAthenaOauthScopes(
  connectionData: ConnectionDomain.ConnectionUpdateRequest
): ConnectionDomain.ConnectionUpdateRequest
function withCanonicalAthenaOauthScopes(
  connectionData:
    | ConnectionDomain.ConnectionCreateRequest
    | ConnectionDomain.ConnectionUpdateRequest
):
  | ConnectionDomain.ConnectionCreateRequest
  | ConnectionDomain.ConnectionUpdateRequest {
  const { config } = connectionData

  if (config.type !== 'api') {
    return connectionData
  }

  const { auth } = config

  if (
    !auth ||
    auth.type !== 'oauth2_client_credentials' ||
    (!isAthenaEndpoint(config.url) && !isAthenaEndpoint(auth.token_url))
  ) {
    return connectionData
  }

  return {
    ...connectionData,
    config: {
      ...config,
      auth: {
        ...auth,
        scopes: [...ATHENA_OAUTH_SCOPES]
      }
    }
  }
}

function hasPassword(
  config: ConnectionDomain.ConnectionData['config']
): config is ConnectionDomain.ConnectionData['config'] & { password: string } {
  return (
    'password' in config &&
    typeof config.password === 'string' &&
    config.password.length > 0
  )
}

// Sensitive credential field per API auth type. Used to carry the stored
// credential forward when a partial update supplies an auth object without it
// (e.g. editing the OAuth2 client_id while the client secret stays locked).
const API_AUTH_SECRET_FIELD_BY_TYPE: Record<string, string> = {
  bearer: 'token',
  basic: 'password',
  api_key: 'key',
  oauth2_client_credentials: 'client_secret'
}

/**
 * Merges an API config partial update over the stored config, preserving the
 * stored auth credential when the update's auth object omits it. This is the
 * API-auth equivalent of the stored-password merge for SQL/SMB configs: a
 * client sends auth without its secret to mean "keep the stored one". The
 * credential is only carried forward when the stored auth is the same type;
 * switching auth types requires a complete auth object.
 */
function mergeApiConfigPreservingAuthSecret(
  updateConfig: ConnectionConfigRecord,
  existingConfig: ConnectionConfigRecord
): ConnectionConfigRecord {
  const mergedConfig: ConnectionConfigRecord = {
    ...existingConfig,
    ...updateConfig,
    type: 'api'
  }
  const updateAuth = updateConfig.auth
  const existingAuth = existingConfig.auth
  if (!updateAuth || typeof updateAuth !== 'object') {
    return mergedConfig
  }
  const secretField = API_AUTH_SECRET_FIELD_BY_TYPE[updateAuth.type]
  if (
    secretField &&
    !updateAuth[secretField] &&
    existingAuth &&
    typeof existingAuth === 'object' &&
    existingAuth.type === updateAuth.type &&
    existingAuth[secretField]
  ) {
    mergedConfig.auth = {
      ...updateAuth,
      [secretField]: existingAuth[secretField]
    }
  }
  return mergedConfig
}

export class EHRConnectionService extends BaseEnvironment {
  /**
   * GET /connection-manager/api/v1/connections/{connectionId}
   * Returns: ConnectionDocument
   */
  async getConnectionById(
    connectionId: string,
    requestId?: string,
    userId?: string
  ): Promise<ConnectionDomain.ConnectionGetResponse> {
    const url = `${this.appConfig.apiGatewayUrl}/connection-manager/api/v1/connections/${connectionId}`
    try {
      const response = await this.environment.fetchClient.get(url)
      // Strip 'time' field from gateway response to match middleware schema
      return this._stripTimeField(response.data)
    } catch (error) {
      this.logger.error({
        message: 'Gateway call failed while getting connection by ID',
        requestId: requestId || 'unknown',
        userId: userId || 'unknown',
        metadata: {
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      })
      throw this._enhanceError(error)
    }
  }

  /**
   * GET /connection-manager/api/v1/connections
   * Returns: GetConnectionsResponse containing connections array
   * @param size - Maximum number of connections to return (default: 10000)
   */
  async getConnections(
    requestId?: string,
    userId?: string,
    size: number = 10000
  ): Promise<ConnectionDomain.ConnectionsGetResponse> {
    const url = `${this.appConfig.apiGatewayUrl}/connection-manager/api/v1/connections?size=${size}`
    try {
      const response = await this.environment.fetchClient.get(url)
      // Strip 'time' field from each connection in the response
      const data = response.data
      if (data.connections && Array.isArray(data.connections)) {
        data.connections = data.connections.map((conn: any) =>
          this._stripTimeField(conn)
        )
      }
      return data
    } catch (error) {
      this.logger.error({
        message: 'Gateway call failed while getting connections',
        requestId: requestId || 'unknown',
        userId: userId || 'unknown',
        metadata: {
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      })
      throw this._enhanceError(error)
    }
  }

  /**
   * POST /connection-manager/api/v1/connections/batch-get
   * Request body: { ids: string[] }
   * Returns: ConnectionGetResponse[]
   *
   * Bulk-fetches connections by ID through the connection manager so callers
   * read from the authoritative store (relational-data or Elasticsearch,
   * whichever the persistence feature flag selects) instead of querying a raw
   * index directly. IDs are de-duplicated and split into chunks no larger than
   * the manager's per-request cap, and results are aggregated across chunks so
   * nothing is dropped regardless of how many IDs are requested.
   */
  async getConnectionsByIds(
    connectionIds: string[],
    requestId?: string,
    userId?: string
  ): Promise<ConnectionDomain.ConnectionGetResponse[]> {
    const uniqueIds = Array.from(
      new Set(
        connectionIds.filter(id => typeof id === 'string' && id.length > 0)
      )
    )

    if (uniqueIds.length === 0) {
      return []
    }

    const url = `${this.appConfig.apiGatewayUrl}/connection-manager/api/v1/connections/batch-get`
    const connections: ConnectionDomain.ConnectionGetResponse[] = []

    for (let i = 0; i < uniqueIds.length; i += CONNECTION_BATCH_GET_LIMIT) {
      const batchIds = uniqueIds.slice(i, i + CONNECTION_BATCH_GET_LIMIT)

      try {
        const response = await this.environment.fetchClient.post(url, {
          ids: batchIds
        })

        const rawConnections = Array.isArray(response.data?.connections)
          ? response.data.connections
          : []

        for (const rawConnection of rawConnections) {
          // Strip 'time' to match the middleware schema, mirroring the single
          // getConnectionById response shape.
          connections.push(this._stripTimeField(rawConnection))
        }
      } catch (error) {
        this.logger.error({
          message: 'Gateway call failed while fetching connections by ID',
          requestId: requestId || 'unknown',
          userId: userId || 'unknown',
          metadata: {
            error: error instanceof Error ? error.message : 'Unknown error',
            connectionCount: batchIds.length
          }
        })
        throw this._enhanceError(error)
      }
    }

    return connections
  }

  /**
   * POST /connection-manager/api/v1/connections
   * Request body: any
   * Returns: ConnectionDocument
   */
  async createConnection(
    requestBody: ConnectionDomain.ConnectionCreateRequest,
    requestId?: string,
    userId?: string
  ): Promise<ConnectionDomain.ConnectionCreateResponse> {
    const url = `${this.appConfig.apiGatewayUrl}/connection-manager/api/v1/connections`
    try {
      const requestBodyWithAthenaScopes =
        withCanonicalAthenaOauthScopes(requestBody)
      // Add default time field for gateway (required by backend Pydantic models)
      const requestBodyWithTime = {
        ...requestBodyWithAthenaScopes,
        time: '00:00:00'
      }
      const response = await this.environment.fetchClient.post(
        url,
        requestBodyWithTime
      )
      // Strip 'time' field from gateway response to match middleware schema
      return this._stripTimeField(response.data)
    } catch (error) {
      this.logger.error({
        message: 'Gateway call failed while creating connection',
        requestId: requestId || 'unknown',
        userId: userId || 'unknown',
        metadata: {
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      })
      throw this._enhanceError(error)
    }
  }

  /**
   * POST /connection-manager/api/v1/test-connection/{connectionId}
   * Returns: { success: boolean; message: string }
   */
  async testConnectionbyId(
    connectionId: string,
    orgId: string,
    requestId?: string,
    userId?: string
  ): Promise<any> {
    const url = `${this.appConfig.apiGatewayUrl}/connection-manager/api/v1/test-connection/${orgId}/${connectionId}`

    try {
      const response = await this.environment.fetchClient.get(url)

      return response.data
    } catch (error) {
      this.logger.error({
        message: 'Gateway call failed while testing connection',
        requestId: requestId || 'unknown',
        userId: userId || 'unknown',
        metadata: {
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      })

      throw this._enhanceError(error)
    }
  }

  /**
   * POST /connection-manager/api/v1/test-connection
   * Returns: { success: boolean; message: string }
   */
  async testConnection(
    connectionData: ConnectionDomain.ConnectionData,
    requestId?: string,
    userId?: string
  ): Promise<any> {
    const url = `${this.appConfig.apiGatewayUrl}/connection-manager/api/v1/test-connection`
    const connectionDataWithAthenaScopes =
      withCanonicalAthenaOauthScopes(connectionData)
    const finalConfig = hasPassword(connectionDataWithAthenaScopes.config)
      ? {
          ...connectionDataWithAthenaScopes.config,
          password: Buffer.from(
            connectionDataWithAthenaScopes.config.password,
            'base64'
          ).toString('utf8')
        }
      : connectionDataWithAthenaScopes.config

    // Add default time field for gateway (required by backend Pydantic models)
    const finalConnectionData = {
      ...connectionDataWithAthenaScopes,
      time: '00:00:00',
      config: finalConfig
    }

    try {
      const response = await this.environment.fetchClient.post(
        url,
        finalConnectionData
      )
      return response.data
    } catch (error) {
      this.logger.error({
        message: 'Gateway call failed while testing connection',
        requestId: requestId || 'unknown',
        userId: userId || 'unknown',
        metadata: {
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      })
      throw this._enhanceError(error)
    }
  }

  /**
   * Test connection with partial updates
   * Retrieves the existing connection WITH PASSWORD from backend, merges partial updates, then tests
   * This allows testing connection changes without providing password (e.g., testing host change while password remains locked)
   */
  async testConnectionWithPartialUpdate(
    connectionId: string,
    partialUpdate: ConnectionDomain.ConnectionPartialTestBody,
    requestId?: string,
    userId?: string
  ): Promise<any> {
    this.logger.info({
      message:
        'Testing connection with partial updates - retrieving full connection from backend',
      requestId: requestId || 'unknown',
      userId: userId || 'unknown',
      metadata: {
        connectionId
      }
    })

    // Get the full connection from backend (including password)
    // Unlike the middleware GET endpoint, the backend stores and can retrieve the password
    const backendUrl = `${this.appConfig.apiGatewayUrl}/connection-manager/api/v1/connections/${connectionId}`
    let existingConnectionWithPassword: any

    try {
      const response = await this.environment.fetchClient.get(backendUrl)
      existingConnectionWithPassword = response.data
    } catch (error) {
      this.logger.error({
        message: 'Failed to retrieve connection from backend for partial test',
        requestId: requestId || 'unknown',
        userId: userId || 'unknown',
        metadata: {
          connectionId,
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      })
      throw this._enhanceError(error)
    }

    // Merge partial updates with existing connection
    // Keep the stored password if not provided in update
    const mergedConfig = partialUpdate.config
      ? (() => {
          const resolvedType =
            partialUpdate.config.type ??
            existingConnectionWithPassword.config.type
          const partialConfig = partialUpdate.config as ConnectionConfigRecord
          const existingConfig =
            existingConnectionWithPassword.config as ConnectionConfigRecord

          if (resolvedType === 'api') {
            return mergeApiConfigPreservingAuthSecret(
              partialConfig,
              existingConfig
            )
          }

          if (resolvedType !== 'sql' && resolvedType !== 'smb') {
            return {
              ...existingConfig,
              ...partialConfig,
              type: resolvedType
            }
          }

          const baseConfig = {
            type: resolvedType,
            host: partialConfig.host ?? existingConfig.host,
            port: partialConfig.port ?? existingConfig.port,
            user: partialConfig.user ?? existingConfig.user,
            password:
              partialConfig.password ??
              // Backend password is plaintext, but testConnection expects base64
              // So encode it before passing to testConnection
              this._safeEncodePasswordToBase64(
                existingConfig.password,
                connectionId
              )
          }

          if (resolvedType === 'smb') {
            return {
              ...baseConfig,
              type: 'smb' as const,
              share:
                partialConfig.share ??
                existingConfig.share ??
                existingConfig.database ??
                '',
              database: partialConfig.database ?? existingConfig.database ?? ''
            }
          }

          return {
            ...baseConfig,
            type: 'sql' as const,
            database: partialConfig.database ?? existingConfig.database ?? ''
          }
        })()
      : {
          ...existingConnectionWithPassword.config,
          // Encode backend password to base64 for testConnection
          password: this._safeEncodePasswordToBase64(
            existingConnectionWithPassword.config.password,
            connectionId
          )
        }

    // Merge partial updates with existing connection (omit id for test endpoint)
    const mergedConnectionData: ConnectionDomain.ConnectionData = {
      name: partialUpdate.name ?? existingConnectionWithPassword.name,
      type: partialUpdate.type ?? existingConnectionWithPassword.type,
      frequency:
        partialUpdate.frequency ?? existingConnectionWithPassword.frequency,
      config: mergedConfig
    }

    this.logger.info({
      message:
        'Merged partial updates with existing connection, testing merged connection',
      requestId: requestId || 'unknown',
      userId: userId || 'unknown',
      metadata: {
        connectionId,
        configUpdated: !!partialUpdate.config,
        passwordProvided: !!partialUpdate.config?.password,
        fieldsUpdated: partialUpdate.config
          ? Object.keys(partialUpdate.config).filter(k => k !== 'type')
          : []
      }
    })

    // Test the merged connection (includes stored password if not updated)
    return this.testConnection(mergedConnectionData, requestId, userId)
  }

  /**
   * DELETE /connection-manager/api/v1/connections/{connectionId}
   * Returns: { success: boolean; message: string }
   */
  async deleteConnection(
    connectionId: string,
    requestId?: string,
    userId?: string
  ): Promise<{ success: boolean; message: string }> {
    const url = `${this.appConfig.apiGatewayUrl}/connection-manager/api/v1/connections/${connectionId}`
    try {
      const response = await this.environment.fetchClient.delete(url)
      return response.data
    } catch (error) {
      this.logger.error({
        message: 'Gateway call failed while deleting connection',
        requestId: requestId || 'unknown',
        userId: userId || 'unknown',
        metadata: {
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      })
      throw this._enhanceError(error)
    }
  }

  async updateConnection(
    connectionId: string,
    connectionData: ConnectionDomain.ConnectionData,
    requestId?: string,
    userId?: string
  ): Promise<ConnectionDomain.ConnectionUpdateResponse> {
    const url = `${this.appConfig.apiGatewayUrl}/connection-manager/api/v1/connections/${connectionId}`
    try {
      const connectionDataWithAthenaScopes =
        withCanonicalAthenaOauthScopes(connectionData)
      // Add default time field for gateway (required by backend Pydantic models)
      const connectionDataWithTime = {
        ...connectionDataWithAthenaScopes,
        time: '00:00:00'
      }
      const response = await this.environment.fetchClient.put(
        url,
        connectionDataWithTime
      )
      // Strip 'time' field from gateway response to match middleware schema
      return this._stripTimeField(response.data)
    } catch (error) {
      this.logger.error({
        message: 'Gateway call failed while updating connection',
        requestId: requestId || 'unknown',
        userId: userId || 'unknown',
        metadata: {
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      })
      throw this._enhanceError(error)
    }
  }

  async updateConnectionPartial(
    connectionId: string,
    connectionData: ConnectionDomain.ConnectionUpdateRequest,
    requestId?: string,
    userId?: string
  ): Promise<ConnectionDomain.ConnectionUpdateResponse> {
    this.logger.info({
      message:
        'Updating connection with partial data - retrieving full connection from backend',
      requestId: requestId || 'unknown',
      userId: userId || 'unknown',
      metadata: {
        connectionId,
        hasPassword:
          'config' in connectionData &&
          connectionData.config &&
          'password' in connectionData.config &&
          !!connectionData.config.password
      }
    })

    // Get the full connection from backend (including password)
    // Unlike the middleware GET endpoint, the backend stores and can retrieve the password
    const backendUrl = `${this.appConfig.apiGatewayUrl}/connection-manager/api/v1/connections/${connectionId}`
    let existingConnectionWithPassword: any

    try {
      const response = await this.environment.fetchClient.get(backendUrl)
      existingConnectionWithPassword = response.data
    } catch (error) {
      this.logger.error({
        message:
          'Failed to retrieve connection from backend for partial update',
        requestId: requestId || 'unknown',
        userId: userId || 'unknown',
        metadata: {
          connectionId,
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      })
      throw this._enhanceError(error)
    }

    // Merge partial updates with existing connection
    // Keep the stored password if not provided in update
    const mergedConfig = connectionData.config
      ? (() => {
          const resolvedType =
            connectionData.config.type ??
            existingConnectionWithPassword.config.type
          const updateConfig = connectionData.config as ConnectionConfigRecord
          const existingConfig =
            existingConnectionWithPassword.config as ConnectionConfigRecord

          if (resolvedType === 'api') {
            return mergeApiConfigPreservingAuthSecret(
              updateConfig,
              existingConfig
            )
          }

          if (resolvedType !== 'sql' && resolvedType !== 'smb') {
            return {
              ...existingConfig,
              ...updateConfig,
              type: resolvedType
            }
          }

          const baseConfig = {
            type: resolvedType,
            host: updateConfig.host ?? existingConfig.host,
            port: updateConfig.port ?? existingConfig.port,
            user: updateConfig.user ?? existingConfig.user,
            password:
              'password' in updateConfig && updateConfig.password
                ? updateConfig.password
                : // Use existing password from backend
                  existingConfig.password
          }

          if (resolvedType === 'smb') {
            return {
              ...baseConfig,
              type: 'smb' as const,
              share:
                'share' in updateConfig
                  ? updateConfig.share
                  : (existingConfig.share ?? existingConfig.database ?? ''),
              database:
                'database' in updateConfig
                  ? updateConfig.database
                  : (existingConfig.database ?? '')
            }
          }

          return {
            ...baseConfig,
            type: 'sql' as const,
            database:
              'database' in updateConfig
                ? updateConfig.database
                : (existingConfig.database ?? '')
          }
        })()
      : existingConnectionWithPassword.config

    // Merge partial updates with existing connection
    const mergedConnectionDataWithAthenaScopes = withCanonicalAthenaOauthScopes(
      {
        name: connectionData.name ?? existingConnectionWithPassword.name,
        type: connectionData.type ?? existingConnectionWithPassword.type,
        frequency:
          connectionData.frequency ?? existingConnectionWithPassword.frequency,
        config: mergedConfig
      } satisfies ConnectionDomain.ConnectionData
    )

    const mergedConnectionData = {
      ...mergedConnectionDataWithAthenaScopes,
      time: '00:00:00' // Required by backend
    }

    this.logger.info({
      message: 'Merged partial updates with existing connection, updating',
      requestId: requestId || 'unknown',
      userId: userId || 'unknown',
      metadata: {
        connectionId,
        configUpdated: !!connectionData.config,
        passwordProvided:
          connectionData.config &&
          'password' in connectionData.config &&
          !!connectionData.config.password
      }
    })

    try {
      const response = await this.environment.fetchClient.put(
        backendUrl,
        mergedConnectionData
      )
      // Strip 'time' field from gateway response to match middleware schema
      return this._stripTimeField(response.data)
    } catch (error) {
      this.logger.error({
        message: 'Gateway call failed while updating connection (partial)',
        requestId: requestId || 'unknown',
        userId: userId || 'unknown',
        metadata: {
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      })
      throw this._enhanceError(error)
    }
  }

  /**
   * PRIVATE
   */

  /**
   * Enhances error messages with API response data for better upstream error visibility
   */
  private _enhanceError(error: any): Error {
    if (error.response?.data?.detail) {
      error.message = JSON.stringify(error.response.data.detail)
    }
    return error
  }

  /**
   * Validates that the value from the backend is a non-empty string, then encodes it as base64.
   * Throws if the password is null, undefined, not a string, or empty to prevent silent
   * security failures or unexpected runtime errors when encoding.
   */
  private _safeEncodePasswordToBase64(
    password: unknown,
    connectionId?: string
  ): string {
    if (password === null || password === undefined) {
      throw new Error(
        `Backend returned a null or undefined password for connection${connectionId ? ` '${connectionId}'` : ''}. Cannot encode to base64.`
      )
    }
    if (typeof password !== 'string') {
      throw new Error(
        `Backend returned password in unexpected format (${typeof password}) for connection${connectionId ? ` '${connectionId}'` : ''}. Expected a plain-text string.`
      )
    }
    if (password.length === 0) {
      throw new Error(
        `Backend returned an empty password for connection${connectionId ? ` '${connectionId}'` : ''}. Cannot encode to base64.`
      )
    }
    return Buffer.from(password).toString('base64')
  }

  /**
   * Strips the 'time' field from gateway connection responses
   * Gateway includes 'time', but middleware schema omits it
   */
  private _stripTimeField(data: any): any {
    if (!data || typeof data !== 'object') return data
    const { time, ...rest } = data
    return rest
  }
}
