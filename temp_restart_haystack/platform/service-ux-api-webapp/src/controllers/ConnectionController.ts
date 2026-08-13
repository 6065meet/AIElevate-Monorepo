import { getExceptionMessage } from '@/library-common-resources/errors/exceptions'
import { maskProperties } from '@/library-common-resources/utils/transformers/maskProperties'
import type { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'
import type { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'
import {
  validateExistingConnectionId,
  validateTestConnectionData
} from '../lib/routes-helper-functions'

export class ConnectionController extends BaseEnvironment {
  /**
   * Checks connection health across all organizations.
   *
   * What it does:
   * 1. Retrieves all organizations
   * 2. Resolves connection IDs from both legacy (`connection_id`) and
   *    multi-connection (`connection_ids`) formats
   * 3. Tests each connection using `testConnectionById`
   * 4. Returns aggregate execution metrics
   *
   * @param requestId - Optional request identifier for tracing/log correlation
   * @param userId - Optional user identifier for tracing/log correlation
   * @returns Summary metrics for organizations and tested connections
   */
  async checkOrganizationConnections(
    requestId?: string,
    userId?: string
  ): Promise<{
    totalOrganizations: number
    skippedOrganizations: number
    checkedConnections: number
    successfulChecks: number
    failedChecks: number
  }> {
    this.logger.info({
      message: 'Checking organization connections',
      requestId,
      userId
    })

    try {
      const organizations =
        await this.environment.organizationsController.getAllOrganizations(
          requestId,
          userId
        )

      if (organizations.length === 0) {
        const emptyResult = {
          totalOrganizations: 0,
          skippedOrganizations: 0,
          checkedConnections: 0,
          successfulChecks: 0,
          failedChecks: 0
        }

        this.logger.info({
          message: 'No organizations found for connection checks',
          requestId,
          userId,
          metadata: emptyResult
        })

        return emptyResult
      }

      let checkedConnections = 0
      let successfulChecks = 0
      let failedChecks = 0
      let skippedOrganizations = 0

      for (const organization of organizations) {
        const orgId = organization.id
        const connectionIds = Array.from(
          new Set([
            ...(organization.connection_ids || []),
            ...(organization.connection_id ? [organization.connection_id] : [])
          ])
        )

        if (connectionIds.length === 0) {
          skippedOrganizations += 1
          this.logger.warn({
            message:
              'Skipping organization connection checks because no connection IDs were found',
            requestId,
            userId,
            metadata: {
              orgId
            }
          })
          continue
        }

        const testResults = await Promise.allSettled(
          connectionIds.map(async connectionId => {
            return this.testConnectionById(
              connectionId,
              orgId,
              requestId,
              userId
            )
          })
        )

        checkedConnections += connectionIds.length

        for (const result of testResults) {
          if (result.status === 'fulfilled' && result.value.success) {
            successfulChecks += 1
          } else {
            failedChecks += 1
          }
        }
      }

      const summary = {
        totalOrganizations: organizations.length,
        skippedOrganizations,
        checkedConnections,
        successfulChecks,
        failedChecks
      }

      this.logger.info({
        message: 'Organization connection checks completed',
        requestId,
        userId,
        metadata: summary
      })

      return summary
    } catch (error) {
      this.logger.error({
        message: 'Failed to check organization connections',
        requestId,
        userId,
        metadata: {
          error: getExceptionMessage(error)
        }
      })
      throw error
    }
  }

  /**
   * Normalize connection response by ensuring config has the discriminated 'type' field.
   * Legacy connections from the EHR service may not have 'type' in their config object.
   * TODO: Remove this normalization logic once all connections in the EHR service have been migrated to include the 'type' field in their config.
   */
  private normalizeConnectionResponse(
    connection: ConnectionDomain.ConnectionGetResponse
  ): ConnectionDomain.ConnectionGetResponse {
    // If config already has type field matching connection type, return as-is
    if (
      'type' in connection.config &&
      connection.config.type === connection.type
    ) {
      return connection
    }

    // Construct properly typed config based on connection type
    if (connection.type === 'sql') {
      return {
        ...connection,
        config: {
          type: 'sql' as const,
          host: connection.config.host,
          port: connection.config.port,
          user: connection.config.user,
          database: connection.config.database || ''
        }
      }
    }

    if (connection.type === 'smb') {
      const smbConfig: {
        type: 'smb'
        host: string
        port: number
        user: string
        share: string
        database?: string
      } = {
        type: 'smb' as const,
        host: connection.config.host,
        port: connection.config.port,
        user: connection.config.user,
        share:
          ('share' in connection.config && connection.config.share) ||
          connection.config.database ||
          ''
      }

      // SMB database is optional
      if ('database' in connection.config && connection.config.database) {
        smbConfig.database = connection.config.database
      }

      return {
        ...connection,
        config: smbConfig
      }
    }

    // If unknown connection type (e.g., 'api'), return as-is
    return connection
  }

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

  async testConnectionWithPartialUpdate(
    connectionId: string,
    partialUpdate: ConnectionDomain.ConnectionPartialTestBody,
    requestId?: string,
    userId?: string
  ): Promise<ConnectionDomain.ConnectionTestResponse> {
    this.logger.info({
      message: 'Testing connection with partial updates',
      requestId,
      userId,
      metadata: {
        connectionId,
        hasConfigUpdates: !!partialUpdate.config
      }
    })

    const results =
      await this.environment.ehrConnectionService.testConnectionWithPartialUpdate(
        connectionId,
        partialUpdate,
        requestId,
        userId
      )

    this.logger.info({
      message: 'Connection test with partial updates completed',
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

    // Normalize the connection response to ensure discriminated union compliance
    const normalizedConnection =
      this.normalizeConnectionResponse(connectionData)

    // Mask sensitive data in the connection data
    const safeConnectionData = maskProperties(normalizedConnection, [
      'password'
    ])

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

    // Normalize the connection response to ensure discriminated union compliance
    const normalizedConnection =
      this.normalizeConnectionResponse(updatedConnection)

    // Mask sensitive data in the connection data
    const safeUpdatedConnectionData = maskProperties(normalizedConnection, [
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

  async updateConnectionPartial(
    connectionId: string,
    connectionData: ConnectionDomain.ConnectionUpdateRequest,
    requestId?: string,
    userId?: string
  ): Promise<ConnectionDomain.ConnectionUpdateResponse> {
    const validatedConnectionData = validateTestConnectionData(
      this.environment,
      connectionData
    )
    this.logger.info({
      message: 'Updating connection by ID (partial update)',
      requestId,
      userId,
      metadata: {
        connectionId,
        connectionName: validatedConnectionData.name,
        connectionType: validatedConnectionData.type,
        hasPassword:
          'password' in validatedConnectionData.config &&
          !!validatedConnectionData.config.password
      }
    })

    const serviceResponse =
      await this.environment.ehrConnectionService.updateConnectionPartial(
        connectionId,
        validatedConnectionData,
        requestId,
        userId
      )
    const updatedConnection = { ...serviceResponse }

    // Normalize the connection response to ensure discriminated union compliance
    const normalizedConnection =
      this.normalizeConnectionResponse(updatedConnection)

    // Mask sensitive data in the connection data
    const safeUpdatedConnectionData = maskProperties(normalizedConnection, [
      'password'
    ])

    this.logger.info({
      message: 'Connection updated successfully (partial)',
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
