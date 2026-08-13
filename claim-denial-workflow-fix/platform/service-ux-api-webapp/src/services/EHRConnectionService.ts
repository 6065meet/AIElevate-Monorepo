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
}
