import { maskProperties } from '@/library-common-resources/utils/transformers/maskProperties'
import type { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'
import type { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'
import {
  validateExistingConnectionId,
  validateTestConnectionData
} from '../lib/routes-helper-functions'

export class ConnectionController extends BaseEnvironment {
  async testConnection(
    connection: ConnectionDomain.ConnectionData,
    requestId?: string,
    userId?: string
  ): Promise<OrganizationDomain.OrganizationTestConnectionResponse> {
    this.logger.info({
      message: 'Testing connection using EHRConnectionService',
      requestId,
      userId
    })

    const results = await this.environment.ehrConnectionService.testConnection(
      connection,
      requestId,
      userId
    )

    this.logger.info({
      message: 'Connection test completed',
      requestId,
      userId,
      metadata: {
        success: results.success
      }
    })

    return results
  }

  async testConnectionById(
    connectionId: string,
    orgId: string,
    requestId?: string,
    userId?: string
  ): Promise<ConnectionDomain.ConnectionTestResponse> {
    await validateExistingConnectionId(this.environment, connectionId, orgId)

    this.logger.info({
      message: 'Testing connection by ID using EHRConnectionService',
      requestId,
      userId,
      metadata: {
        connectionId
      }
    })

    const results =
      await this.environment.ehrConnectionService.testConnectionbyId(
        connectionId,
        orgId,
        requestId,
        userId
      )

    this.logger.info({
      message: 'Connection test by ID completed',
      requestId,
      userId,
      metadata: {
        success: results.success
      }
    })

    return results
  }

  async getConnectionById(
    connectionId: string,
    requestId?: string,
    userId?: string
  ): Promise<ConnectionDomain.ConnectionGetResponse> {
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

    this.logger.info({
      message: 'Connection retrieved successfully',
      requestId,
      userId,
      metadata: {
        connectionId,
        connectionType: safeConnectionData.type || 'unknown'
      }
    })

    return safeConnectionData
  }

  async updateConnection(
    connectionId: string,
    connectionData: ConnectionDomain.ConnectionData,
    requestId?: string,
    userId?: string
  ): Promise<ConnectionDomain.ConnectionResponse> {
    const validatedConnectionData = validateTestConnectionData(
      this.environment,
      connectionData
    )
    this.logger.info({
      message: 'Updating connection by ID',
      requestId,
      userId,
      metadata: {
        connectionId,
        connectionName: validatedConnectionData.name,
        connectionType: validatedConnectionData.type
      }
    })

    const serviceResponse =
      await this.environment.ehrConnectionService.updateConnection(
        connectionId,
        validatedConnectionData,
        requestId,
        userId
      )
    const updatedConnection = { ...serviceResponse }

    // No need to transform error field - keep it as is

    // Mask sensitive data in the connection data
    const safeUpdatedConnectionData = maskProperties(updatedConnection, [
      'password'
    ])

    this.logger.info({
      message: 'Connection updated successfully',
      requestId,
      userId,
      metadata: {
        connectionId: safeUpdatedConnectionData.id,
        connectionType: safeUpdatedConnectionData.type
      }
    })

    return safeUpdatedConnectionData
  }
}
