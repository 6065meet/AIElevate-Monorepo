import type { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'

export class EHRConnectionService extends BaseEnvironment {
  /**
   * Enhances error messages with API response data for better upstream error visibility
   */
  private enhanceError(error: any): Error {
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
  private safeEncodePasswordToBase64(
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
  private stripTimeField(data: any): any {
    if (!data || typeof data !== 'object') return data
    const { time, ...rest } = data
    return rest
  }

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
      return this.stripTimeField(response.data)
    } catch (error) {
      this.logger.error({
        message: 'Gateway call failed while getting connection by ID',
        requestId: requestId || 'unknown',
        userId: userId || 'unknown',
        metadata: {
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      })
      throw this.enhanceError(error)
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
          this.stripTimeField(conn)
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
      throw this.enhanceError(error)
    }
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
      // Add default time field for gateway (required by backend Pydantic models)
      const requestBodyWithTime = {
        ...requestBody,
        time: '00:00:00'
      }
      const response = await this.environment.fetchClient.post(
        url,
        requestBodyWithTime
      )
      // Strip 'time' field from gateway response to match middleware schema
      return this.stripTimeField(response.data)
    } catch (error) {
      this.logger.error({
        message: 'Gateway call failed while creating connection',
        requestId: requestId || 'unknown',
        userId: userId || 'unknown',
        metadata: {
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      })
      throw this.enhanceError(error)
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

      throw this.enhanceError(error)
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
    const password = Buffer.from(
      connectionData.config.password,
      'base64'
    ).toString('utf8')

    // Add default time field for gateway (required by backend Pydantic models)
    const finalConnectionData = {
      ...connectionData,
      time: '00:00:00',
      config: {
        ...connectionData.config,
        password
      }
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
      throw this.enhanceError(error)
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
      throw this.enhanceError(error)
    }

    // Merge partial updates with existing connection
    // Keep the stored password if not provided in update
    const mergedConfig = partialUpdate.config
      ? (() => {
          const resolvedType =
            partialUpdate.config.type ??
            existingConnectionWithPassword.config.type
          const baseConfig = {
            type: resolvedType,
            host:
              partialUpdate.config.host ??
              existingConnectionWithPassword.config.host,
            port:
              partialUpdate.config.port ??
              existingConnectionWithPassword.config.port,
            user:
              partialUpdate.config.user ??
              existingConnectionWithPassword.config.user,
            password:
              partialUpdate.config.password ??
              // Backend password is plaintext, but testConnection expects base64
              // So encode it before passing to testConnection
              this.safeEncodePasswordToBase64(
                existingConnectionWithPassword.config.password,
                connectionId
              )
          }

          if (resolvedType === 'smb') {
            return {
              ...baseConfig,
              type: 'smb' as const,
              share:
                partialUpdate.config.share ??
                existingConnectionWithPassword.config.share ??
                existingConnectionWithPassword.config.database ??
                '',
              database:
                partialUpdate.config.database ??
                existingConnectionWithPassword.config.database ??
                ''
            }
          }

          return {
            ...baseConfig,
            type: 'sql' as const,
            database:
              partialUpdate.config.database ??
              existingConnectionWithPassword.config.database ??
              ''
          }
        })()
      : {
          ...existingConnectionWithPassword.config,
          // Encode backend password to base64 for testConnection
          password: this.safeEncodePasswordToBase64(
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
      throw this.enhanceError(error)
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
      // Add default time field for gateway (required by backend Pydantic models)
      const connectionDataWithTime = {
        ...connectionData,
        time: '00:00:00'
      }
      const response = await this.environment.fetchClient.put(
        url,
        connectionDataWithTime
      )
      // Strip 'time' field from gateway response to match middleware schema
      return this.stripTimeField(response.data)
    } catch (error) {
      this.logger.error({
        message: 'Gateway call failed while updating connection',
        requestId: requestId || 'unknown',
        userId: userId || 'unknown',
        metadata: {
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      })
      throw this.enhanceError(error)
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
      throw this.enhanceError(error)
    }

    // Merge partial updates with existing connection
    // Keep the stored password if not provided in update
    const mergedConfig = connectionData.config
      ? (() => {
          const resolvedType =
            connectionData.config.type ??
            existingConnectionWithPassword.config.type
          const baseConfig = {
            type: resolvedType,
            host:
              connectionData.config.host ??
              existingConnectionWithPassword.config.host,
            port:
              connectionData.config.port ??
              existingConnectionWithPassword.config.port,
            user:
              connectionData.config.user ??
              existingConnectionWithPassword.config.user,
            password:
              'password' in connectionData.config &&
              connectionData.config.password
                ? connectionData.config.password
                : // Use existing password from backend
                  existingConnectionWithPassword.config.password
          }

          if (resolvedType === 'smb') {
            return {
              ...baseConfig,
              type: 'smb' as const,
              share:
                'share' in connectionData.config
                  ? connectionData.config.share
                  : (existingConnectionWithPassword.config.share ??
                    existingConnectionWithPassword.config.database ??
                    ''),
              database:
                'database' in connectionData.config
                  ? connectionData.config.database
                  : (existingConnectionWithPassword.config.database ?? '')
            }
          }

          return {
            ...baseConfig,
            type: 'sql' as const,
            database:
              'database' in connectionData.config
                ? connectionData.config.database
                : (existingConnectionWithPassword.config.database ?? '')
          }
        })()
      : existingConnectionWithPassword.config

    // Merge partial updates with existing connection
    const mergedConnectionData = {
      name: connectionData.name ?? existingConnectionWithPassword.name,
      type: connectionData.type ?? existingConnectionWithPassword.type,
      frequency:
        connectionData.frequency ?? existingConnectionWithPassword.frequency,
      config: mergedConfig,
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
      return this.stripTimeField(response.data)
    } catch (error) {
      this.logger.error({
        message: 'Gateway call failed while updating connection (partial)',
        requestId: requestId || 'unknown',
        userId: userId || 'unknown',
        metadata: {
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      })
      throw this.enhanceError(error)
    }
  }
}
