import type { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'
import {
  validateExistingConnectionId,
  validateTestConnectionData
} from '../lib/routes-helper-functions'

export class ConnectionController extends BaseEnvironment {
  async testConnection(
    connectionData: ConnectionDomain.ConnectionData,
    requestId: string,
    userId?: string
  ): Promise<ConnectionDomain.ConnectionTestResponse> {
    try {
      const validatedConnectionData = validateTestConnectionData(
        this.environment,
        connectionData
      )

      const result = await this.environment.connectionManager.testConnection(
        validatedConnectionData,
        requestId,
        userId
      )
      return result
    } catch (error) {
      this.logger.error({
        message: 'Error testing organization connection',
        requestId,
        userId,
        error: error instanceof Error ? error.message : String(error)
      })
      throw error
    }
  }

  async testConnectionById(
    connectionId: string,
    orgId: string,
    requestId: string,
    userId?: string
  ): Promise<ConnectionDomain.ConnectionTestResponse> {
    try {
      await validateExistingConnectionId(this.environment, connectionId, orgId)
      const result =
        await this.environment.connectionManager.testConnectionById(
          connectionId,
          orgId,
          requestId,
          userId
        )

      return result
    } catch (error) {
      this.logger.error({
        message: 'Error testing connection by ID',
        requestId,
        userId,
        metadata: {
          connectionId,
          error: error instanceof Error ? error.message : String(error)
        }
      })
      throw error
    }
  }

  async getConnectionById(
    connectionId: string,
    requestId: string,
    userId?: string
  ): Promise<ConnectionDomain.ConnectionGetResponse> {
    try {
      const connectionData =
        await this.environment.connectionManager.getConnectionById(
          connectionId,
          requestId,
          userId
        )

      this.logger.info({
        message: 'Connection retrieved successfully',
        requestId,
        userId,
        metadata: {
          connectionId
        }
      })

      return connectionData
    } catch (error) {
      this.logger.error({
        message: 'Error retrieving connection by ID',
        requestId,
        userId,
        metadata: {
          connectionId,
          error: error instanceof Error ? error.message : String(error)
        }
      })
      throw error
    }
  }

  async updateConnection(
    connectionId: string,
    connectionData: ConnectionDomain.ConnectionData,
    requestId: string,
    userId?: string
  ): Promise<ConnectionDomain.ConnectionResponse> {
    try {
      const validatedConnectionData = validateTestConnectionData(
        this.environment,
        connectionData
      )
      const updatedConnection =
        await this.environment.connectionManager.updateConnection(
          connectionId,
          validatedConnectionData,
          requestId,
          userId
        )

      this.logger.info({
        message: 'Connection updated successfully',
        requestId,
        userId,
        metadata: {
          connectionId
        }
      })

      return updatedConnection
    } catch (error) {
      this.logger.error({
        message: 'Error updating connection',
        requestId,
        userId,
        metadata: {
          connectionId,
          error: error instanceof Error ? error.message : String(error)
        }
      })
      throw error
    }
  }
}
