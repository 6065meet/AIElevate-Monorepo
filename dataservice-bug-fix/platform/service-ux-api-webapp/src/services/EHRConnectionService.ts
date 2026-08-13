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
      return response.data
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
   */
  async getConnections(
    requestId?: string,
    userId?: string
  ): Promise<ConnectionDomain.ConnectionsGetResponse> {
    const url = `${this.appConfig.apiGatewayUrl}/connection-manager/api/v1/connections`
    try {
      const response = await this.environment.fetchClient.get(url)
      return response.data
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
      const response = await this.environment.fetchClient.post(url, requestBody)
      return response.data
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

    const finalConnectionData = {
      ...connectionData,
      config: {
        ...connectionData.config,
        password
      }
    } satisfies ConnectionDomain.ConnectionData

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
      const response = await this.environment.fetchClient.put(
        url,
        connectionData
      )
      return response.data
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
