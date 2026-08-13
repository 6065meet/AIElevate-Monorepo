import { getExceptionMessage } from '@/library-common-resources/errors/exceptions'
import { maskProperties } from '@/library-common-resources/utils/transformers/maskProperties'
import { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'
import type { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'
import {
  validateExistingConnectionId,
  validateTestConnectionData
} from '../lib/routes-helper-functions'

const LINKED_ORGANIZATION_REFRESH_CONCURRENCY = 5

function normalizeConnectionIds(
  connectionIds: ReadonlyArray<string | null | undefined>
): string[] {
  return Array.from(
    new Set(
      connectionIds.flatMap(connectionId => {
        if (typeof connectionId !== 'string') {
          return []
        }

        const normalizedConnectionId = connectionId.trim()

        return normalizedConnectionId.length > 0 ? [normalizedConnectionId] : []
      })
    )
  )
}

function normalizeOrganizationIds(
  organizationIds: ReadonlyArray<string | null | undefined>
): string[] {
  return Array.from(
    new Set(
      organizationIds.flatMap(organizationId => {
        if (typeof organizationId !== 'string') {
          return []
        }

        const normalizedOrganizationId = organizationId.trim()

        return normalizedOrganizationId.length > 0
          ? [normalizedOrganizationId]
          : []
      })
    )
  )
}

/**
 * An org is healthy only if every connection test settled and succeeded.
 * Shared aggregation so the cron sweep, post-update recompute, and
 * organization creation all define "healthy" the same way.
 *
 * An empty result set is NOT healthy - unlike a bare `[].every()`, which is
 * vacuously true. Callers are expected to have skipped orgs with no
 * connections before getting here; this keeps "we tested nothing" from
 * reading as a clean bill of health if one ever does not.
 */
export function allConnectionTestsSucceeded(
  testResults: readonly PromiseSettledResult<{ success: boolean }>[]
): boolean {
  return (
    testResults.length > 0 &&
    testResults.every(
      result => result.status === 'fulfilled' && result.value.success
    )
  )
}

function getLegacyString(
  config: Record<string, unknown>,
  key: string,
  fallback = ''
): string {
  const value = config[key]
  return typeof value === 'string' ? value : fallback
}

function getLegacyNumber(
  config: Record<string, unknown>,
  key: string,
  fallback = 0
): number {
  const value = config[key]
  return typeof value === 'number' ? value : fallback
}

export class ConnectionController extends BaseEnvironment {
  private static readonly SENSITIVE_CONNECTION_FIELDS = [
    'password',
    'token',
    'key',
    'client_secret'
  ] as const

  /**
   * Tests every given connection for an org and returns the per-connection
   * settled results. Shared by the cron sweep, post-update recompute, and
   * organization creation so connections are tested (and their pass/fail
   * aggregated via `allConnectionTestsSucceeded`) the same way everywhere.
   */
  async testOrganizationConnections(
    orgId: string,
    connectionIds: readonly string[],
    requestId?: string,
    userId?: string
  ): Promise<PromiseSettledResult<{ success: boolean }>[]> {
    return Promise.allSettled(
      connectionIds.map(connectionId =>
        this.environment.ehrConnectionService.testConnectionbyId(
          connectionId,
          orgId,
          requestId,
          userId
        )
      )
    )
  }

  /**
   * Checks connection health across all organizations.
   *
   * What it does:
   * 1. Retrieves all organizations
   * 2. Resolves connection IDs from the multiconnection `connection_ids` format
   * 3. Tests each connection using `testConnectionById`
   * 4. Returns aggregate execution metrics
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
          new Set(organization.connection_ids || [])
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

        const testResults = await this.testOrganizationConnections(
          orgId,
          connectionIds,
          requestId,
          userId
        )

        checkedConnections += connectionIds.length

        // A single org status update is performed after all connection tests complete to
        // avoid concurrent writes racing to overwrite each other.
        const orgSuccess = allConnectionTestsSucceeded(testResults)

        for (const result of testResults) {
          if (result.status === 'fulfilled' && result.value.success) {
            successfulChecks += 1
          } else {
            failedChecks += 1
          }
        }

        await this._updateOrganizationStatusFromConnectionTest(
          orgId,
          orgSuccess,
          requestId,
          userId
        )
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

  async recomputeOrganizationsLinkedToConnections(
    connectionIds: ReadonlyArray<string | null | undefined>,
    requestId?: string,
    userId?: string,
    seedOrganizationIds: ReadonlyArray<string | null | undefined> = [],
    // Organizations whose status the caller has already computed from a fresh
    // set of connection tests. Recomputing them here would run every one of
    // those tests a second time inside the same request - and a failing
    // credential test is exactly the slow case.
    skipOrganizationIds: ReadonlyArray<string | null | undefined> = []
  ): Promise<string[]> {
    const normalizedConnectionIds = normalizeConnectionIds(connectionIds)
    const normalizedSeedOrganizationIds =
      normalizeOrganizationIds(seedOrganizationIds)
    const skippedOrganizationIds = new Set(
      normalizeOrganizationIds(skipOrganizationIds)
    )

    if (
      normalizedConnectionIds.length === 0 &&
      normalizedSeedOrganizationIds.length === 0
    ) {
      return []
    }

    await this._waitForConnectionsToBeSearchable(
      normalizedConnectionIds,
      requestId,
      userId
    )

    const affectedOrganizationIds = (
      await this._collectAffectedOrganizationIdsForConnections(
        normalizedConnectionIds,
        normalizedSeedOrganizationIds,
        requestId,
        userId
      )
    ).filter(orgId => !skippedOrganizationIds.has(orgId))

    if (affectedOrganizationIds.length === 0) {
      return []
    }

    for (
      let index = 0;
      index < affectedOrganizationIds.length;
      index += LINKED_ORGANIZATION_REFRESH_CONCURRENCY
    ) {
      const organizationBatch = affectedOrganizationIds.slice(
        index,
        index + LINKED_ORGANIZATION_REFRESH_CONCURRENCY
      )

      await Promise.all(
        organizationBatch.map(orgId =>
          this._recomputeOrganizationConnectionStatus(orgId, requestId, userId)
        )
      )
    }

    this.logger.info({
      message:
        'Recomputed linked organization statuses after connection update',
      requestId,
      userId,
      metadata: {
        connectionIds: normalizedConnectionIds,
        affectedOrganizationIds
      }
    })

    return affectedOrganizationIds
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
    const legacyConfig = connection.config as Record<string, unknown>

    if (connection.type === 'sql') {
      return {
        ...connection,
        config: {
          type: 'sql' as const,
          host: getLegacyString(legacyConfig, 'host'),
          port: getLegacyNumber(legacyConfig, 'port'),
          user: getLegacyString(legacyConfig, 'user'),
          database: getLegacyString(legacyConfig, 'database')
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
        host: getLegacyString(legacyConfig, 'host'),
        port: getLegacyNumber(legacyConfig, 'port'),
        user: getLegacyString(legacyConfig, 'user'),
        share:
          getLegacyString(legacyConfig, 'share') ||
          getLegacyString(legacyConfig, 'database')
      }

      // SMB database is optional
      const database = getLegacyString(legacyConfig, 'database')
      if (database) {
        smbConfig.database = database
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

    let results: ConnectionDomain.ConnectionTestResponse

    try {
      results = await this.environment.ehrConnectionService.testConnectionbyId(
        connectionId,
        orgId,
        requestId,
        userId
      )
    } catch (error) {
      await this._updateOrganizationStatusFromConnectionTest(
        orgId,
        false,
        requestId,
        userId,
        connectionId
      )

      throw error
    }

    this.logger.info({
      message: 'Connection test by ID completed',
      requestId,
      userId,
      metadata: {
        success: results.success
      }
    })

    await this._updateOrganizationStatusFromConnectionTest(
      orgId,
      results.success,
      requestId,
      userId,
      connectionId
    )

    return results
  }

  async testConnectionWithPartialUpdate(
    connectionId: string,
    partialUpdate: ConnectionDomain.ConnectionPartialTestBody,
    requestId?: string,
    userId?: string,
    orgId?: string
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

    if (orgId) {
      await validateExistingConnectionId(this.environment, connectionId, orgId)
    }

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

  /**
   * Retrieves a paginated connections list and masks sensitive config values
   * before the payload leaves the webapp boundary.
   */
  async getConnections(
    params: ConnectionDomain.ConnectionGetListParams,
    userContext: { requestId?: string; userId?: string }
  ): Promise<ConnectionDomain.ConnectionGetListParamsResponse> {
    const { requestId, userId } = userContext

    this.logger.info({
      message: 'Retrieving connections list',
      requestId,
      userId,
      metadata: {
        hasFilters: Boolean(params.filter?.length || params.filterOr?.length),
        hasSort: Boolean(params.sort?.length),
        page: 'page' in params ? params.page : undefined,
        size: 'size' in params ? params.size : undefined
      }
    })

    const results =
      await this.environment.dataService.searchDocumentsByListParams(
        this.appConfigEntity.getEsIndex('connections'),
        params,
        userContext
      )

    const parsedResults =
      results.parseHitsWithMetadata<ConnectionDomain.ConnectionGetListParamsResponse>(
        ConnectionDomain.validators.ConnectionGetListParamsDataSchema
      )

    return {
      ...parsedResults,
      data: parsedResults.data.map(connection =>
        maskProperties(this.normalizeConnectionResponse(connection), [
          ...ConnectionController.SENSITIVE_CONNECTION_FIELDS
        ])
      )
    }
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
      ...ConnectionController.SENSITIVE_CONNECTION_FIELDS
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
      ...ConnectionController.SENSITIVE_CONNECTION_FIELDS
    ])

    await this.recomputeOrganizationsLinkedToConnections(
      [connectionId],
      requestId,
      userId
    )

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
    userId?: string,
    orgId?: string
  ): Promise<ConnectionDomain.ConnectionUpdateResponse> {
    if (orgId) {
      await validateExistingConnectionId(this.environment, connectionId, orgId)
    }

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
      ...ConnectionController.SENSITIVE_CONNECTION_FIELDS
    ])

    await this.recomputeOrganizationsLinkedToConnections(
      [connectionId],
      requestId,
      userId
    )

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

  private async _updateOrganizationStatusFromConnectionTest(
    orgId: string | undefined,
    success: boolean,
    requestId?: string,
    userId?: string,
    testedConnectionId?: string
  ): Promise<void> {
    if (!orgId) {
      return
    }

    try {
      await this.environment.organizationsController.updateOrganizationConnectionTestStatus(
        orgId,
        success,
        requestId,
        userId,
        testedConnectionId
      )
    } catch (updateError) {
      this.logger.warn({
        message: 'Failed to update org status from connection test',
        requestId,
        userId,
        metadata: { orgId, error: getExceptionMessage(updateError) }
      })
    }
  }

  private async _waitForConnectionsToBeSearchable(
    connectionIds: readonly string[],
    requestId?: string,
    userId?: string
  ): Promise<void> {
    const searchableResults = await Promise.all(
      connectionIds.map(async connectionId => {
        const isSearchable =
          await this.environment.organizationsController.connectionExists(
            connectionId,
            requestId,
            userId,
            0,
            5,
            50
          )

        if (isSearchable) {
          await new Promise(resolve => setTimeout(resolve, 200))
        }

        return { connectionId, isSearchable }
      })
    )

    const missingConnectionResult = searchableResults.find(
      result => !result.isSearchable
    )

    if (missingConnectionResult) {
      throw new Error(
        `Updated connection ${missingConnectionResult.connectionId} was not searchable after update`
      )
    }
  }

  private async _collectAffectedOrganizationIdsForConnections(
    connectionIds: readonly string[],
    seedOrganizationIds: readonly string[],
    requestId?: string,
    userId?: string
  ): Promise<string[]> {
    const linkedOrganizationIds = await Promise.all(
      connectionIds.map(connectionId =>
        this.environment.organizationsController.getOrganizationIdsLinkedToConnection(
          connectionId,
          requestId,
          userId
        )
      )
    )

    return normalizeOrganizationIds([
      ...seedOrganizationIds,
      ...linkedOrganizationIds.flat()
    ])
  }

  private async _recomputeOrganizationConnectionStatus(
    orgId: string,
    requestId?: string,
    userId?: string
  ): Promise<void> {
    const organization =
      await this.environment.organizationsController.getOrganizationDetails(
        orgId,
        requestId,
        userId
      )

    const connectionIds = normalizeConnectionIds(
      organization.connection_ids ?? []
    )

    if (connectionIds.length === 0) {
      this.logger.warn({
        message:
          'Skipping organization recomputation because no linked connection IDs were found',
        requestId,
        userId,
        metadata: {
          orgId
        }
      })
      return
    }

    const testResults = await this.testOrganizationConnections(
      orgId,
      connectionIds,
      requestId,
      userId
    )

    const orgSuccess = allConnectionTestsSucceeded(testResults)

    await this.environment.organizationsController.persistOrganizationConnectionStatus(
      orgId,
      orgSuccess,
      requestId,
      userId
    )
  }
}
