import { maskProperties } from '@/library-common-resources/utils/transformers/maskProperties'
import { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'
import { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'

export class ConnectionManager extends BaseEnvironment {
  async testConnectionById(
    connectionId: string,
    orgId: string,
    requestId: string,
    userId?: string
  ): Promise<OrganizationDomain.OrganizationTestConnectionResponse> {
    try {
      this.logger.info({
        message: 'Testing connection by ID using EHRConnectionService',
        requestId,
        userId,
        metadata: {
          connectionId
        }
      })
      const result =
        await this.environment.ehrConnectionService.testConnectionbyId(
          connectionId,
          orgId,
          requestId,
          userId
        )

      // Safely parse the test connection response using Zod schema
      const parseResult =
        OrganizationDomain.validators.OrganizationTestConnectionResponseSchema.safeParse(
          result
        )

      if (!parseResult.success) {
        this.logger.error({
          message: 'Invalid test connection response structure',
          requestId,
          userId,
          metadata: {
            connectionId,
            validationErrors: parseResult.error.issues,
            rawData: result
          }
        })
        throw new Error(
          `Invalid test connection response structure for connection ${connectionId}`
        )
      }

      this.logger.info({
        message: 'Connection test by ID completed',
        requestId,
        userId,
        metadata: {
          success: parseResult.data.success
        }
      })

      return parseResult.data
    } catch (error: any) {
      this.logger.error({
        message: 'Error while testing connection by ID',
        requestId,
        userId,
        metadata: {
          connectionId,
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      })
      throw error
    }
  }

  async testConnection(
    connection: ConnectionDomain.ConnectionData,
    requestId: string,
    userId?: string
  ): Promise<OrganizationDomain.OrganizationTestConnectionResponse> {
    try {
      this.logger.info({
        message: 'Testing connection using EHRConnectionService',
        requestId,
        userId
      })

      const result = await this.environment.ehrConnectionService.testConnection(
        connection,
        requestId,
        userId
      )

      // Safely parse the test connection response using Zod schema
      const parseResult =
        OrganizationDomain.validators.OrganizationTestConnectionResponseSchema.safeParse(
          result
        )

      if (!parseResult.success) {
        this.logger.error({
          message: 'Invalid test connection response structure',
          requestId,
          userId,
          metadata: {
            validationErrors: parseResult.error.issues,
            rawData: result
          }
        })
        throw new Error('Invalid test connection response structure')
      }

      this.logger.info({
        message: 'Connection test completed',
        requestId,
        userId,
        metadata: {
          success: parseResult.data.success
        }
      })

      return parseResult.data
    } catch (error: any) {
      this.logger.error({
        message: 'Error while testing connection',
        requestId,
        userId,
        metadata: {
          error: error instanceof Error ? error.message : 'Unknown error'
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
      this.logger.info({
        message: 'Retrieving connection by ID',
        requestId,
        userId,
        metadata: {
          connectionId
        }
      })

      // Use EHRConnectionService instead of DataService
      const connectionData =
        await this.environment.ehrConnectionService.getConnectionById(
          connectionId,
          requestId,
          userId
        )

      // Mask sensitive data in the connection data
      const safeConnectionData = maskProperties(connectionData, ['password'])

      // Safely parse the connection document using Zod schema
      const parseResult =
        ConnectionDomain.validators.ConnectionGetResponseSchema.safeParse(
          safeConnectionData
        )

      if (!parseResult.success) {
        this.logger.error({
          message: 'Invalid connection document structure',
          requestId,
          userId,
          metadata: {
            connectionId,
            validationErrors: parseResult.error.issues,
            rawData: safeConnectionData
          }
        })
        throw new Error(
          `Invalid connection document structure for connection ${connectionId}`
        )
      }

      this.logger.info({
        message: 'Connection retrieved successfully',
        requestId,
        userId,
        metadata: {
          connectionId,
          connectionType: parseResult.data.type || 'unknown'
        }
      })

      return parseResult.data
    } catch (error: any) {
      this.logger.error({
        message: 'Error while retrieving connection by ID',
        requestId,
        userId,
        metadata: {
          connectionId,
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      })

      throw error
    }
  }

  async updateConnection(
    connectionId: string,
    connectionDomain: ConnectionDomain.ConnectionData,
    requestId: string,
    userId?: string
  ): Promise<ConnectionDomain.ConnectionResponse> {
    try {
      this.logger.info({
        message: 'Updating connection by ID',
        requestId,
        userId,
        metadata: {
          connectionId,
          connectionName: connectionDomain.name,
          connectionType: connectionDomain.type
        }
      })

      const serviceResponse =
        await this.environment.ehrConnectionService.updateConnection(
          connectionId,
          connectionDomain,
          requestId,
          userId
        )
      const updatedConnection = { ...serviceResponse }

      if (updatedConnection.error === null) {
        updatedConnection.error = undefined
      }

      // Mask sensitive data in the connection data
      const safeUpdatedConnectionData = maskProperties(updatedConnection, [
        'password'
      ])

      // Safely parse the updated connection document using Zod schema
      const parseResult =
        ConnectionDomain.validators.ConnectionResponseSchema.safeParse(
          safeUpdatedConnectionData
        )

      if (!parseResult.success) {
        this.logger.error({
          message: 'Invalid updated connection document structure',
          requestId,
          userId,
          metadata: {
            connectionId,
            validationErrors: parseResult.error.issues,
            rawData: updatedConnection
          }
        })
        throw new Error(
          `Invalid updated connection document structure for connection ${connectionId}`
        )
      }

      this.logger.info({
        message: 'Connection updated successfully',
        requestId,
        userId,
        metadata: {
          connectionId: parseResult.data.id,
          connectionType: parseResult.data.type
        }
      })

      return parseResult.data
    } catch (error: any) {
      this.logger.error({
        message: 'Error while updating connection by ID',
        requestId,
        userId,
        metadata: {
          connectionId,
          connectionName: connectionDomain.name,
          connectionType: connectionDomain.type,
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      })
      throw error
    }
  }
  async deleteConnection(
    connectionId: string,
    requestId: string,
    userId?: string
  ): Promise<ConnectionDomain.ConnectionDeleteResponse> {
    try {
      this.logger.info({
        message: 'Deleting connection by ID',
        requestId,
        userId,
        metadata: {
          connectionId
        }
      })

      const result =
        await this.environment.ehrConnectionService.deleteConnection(
          connectionId,
          requestId,
          userId
        )

      this.logger.info({
        message: 'Connection deleted successfully',
        requestId,
        userId,
        metadata: {
          connectionId
        }
      })

      // Safely parse the delete connection response using Zod schema
      const parseResult =
        ConnectionDomain.validators.ConnectionDeleteResponseSchema.safeParse(
          result
        )

      if (!parseResult.success) {
        this.logger.error({
          message: 'Invalid delete connection response structure',
          requestId,
          userId,
          metadata: {
            connectionId,
            validationErrors: parseResult.error.issues,
            rawData: result
          }
        })
        throw new Error(
          `Invalid delete connection response structure for connection ${connectionId}`
        )
      }

      return parseResult.data
    } catch (error: any) {
      this.logger.error({
        message: 'Error while deleting connection by ID',
        requestId,
        userId,
        metadata: {
          connectionId,
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      })
      throw error
    }
  }
}
