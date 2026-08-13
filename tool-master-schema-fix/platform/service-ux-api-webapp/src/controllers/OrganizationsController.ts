import { z } from 'zod'
import {
  getExceptionMessage,
  ValidationError
} from '@/library-common-resources/errors/exceptions'
import { Schemas } from '@/library-common-resources/schemas'
import { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'
import {
  EHRVendorDomain,
  getMissingRequiredConnectionTypes,
  getRequiredApiAuthType,
  REQUIRED_API_AUTH_TYPE_LABELS
} from '@/library-common-resources/validators/domains/EHRVendor'
import { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'
import {
  hasRequiredConnectionCredentials,
  validateCreateOrganizationMultipleConnections,
  validateOrganizationUpdate
} from '../lib/routes-helper-functions'
import { allConnectionTestsSucceeded } from './ConnectionController'

/**
 * Re-encodes a plaintext SQL/SMB password to base64 so it survives the
 * `EHRConnectionService.testConnection` decode step (that method's public
 * contract is the base64 shape of the `POST /test-connection` route body).
 *
 * The org create flow starts from `validatedData.connections`, which
 * `validateCreateOrganizationMultipleConnections` has already decoded to
 * plaintext for the gateway-facing `createConnection` call. Handing that
 * same plaintext straight to `testConnection` would double-decode it —
 * SQL/SMB configs would end up with garbage credentials and the gateway
 * would reject the test with "Invalid username or password" (the exact
 * symptom Cypress sanity tests hit on NextGen after PR #4603). API
 * configs carry their secrets under `config.auth` and don't have a
 * top-level `password`, so they were unaffected — matching QA's observation
 * that Athena still passed while NextGen failed.
 *
 * Scoped strictly to SQL/SMB because those are the only types the route
 * helper decodes. Elasticsearch/MongoDB configs also define an optional
 * top-level `password` but arrive here still base64-encoded, so re-encoding
 * them would produce a doubly-encoded secret that `testConnection`'s single
 * decode cannot unwind.
 */
function encodeConnectionPasswordForTestConnection(
  connectionData: ConnectionDomain.ConnectionData
): ConnectionDomain.ConnectionData {
  if (connectionData.type !== 'sql' && connectionData.type !== 'smb') {
    return connectionData
  }
  const config = connectionData.config
  if (
    'password' in config &&
    typeof config.password === 'string' &&
    config.password.length > 0
  ) {
    return {
      ...connectionData,
      config: {
        ...config,
        password: Buffer.from(config.password, 'utf8').toString('base64')
      }
    }
  }
  return connectionData
}

function normalizeConnectionId(value: unknown): string | undefined {
  if (typeof value !== 'string') {
    return undefined
  }

  const normalizedValue = value.trim()

  return normalizedValue.length > 0 ? normalizedValue : undefined
}

function normalizeOrganizationConnectionIds(connectionIds: unknown): string[] {
  return Array.isArray(connectionIds)
    ? Array.from(
        new Set(
          connectionIds.flatMap(connectionId => {
            const normalizedConnectionId = normalizeConnectionId(connectionId)

            return normalizedConnectionId ? [normalizedConnectionId] : []
          })
        )
      )
    : []
}

function assertUniqueConnectionTypes(
  connections: ReadonlyArray<Pick<ConnectionDomain.ConnectionData, 'type'>>
): void {
  const seenTypes = new Set<ConnectionDomain.ConnectionData['type']>()
  const duplicateTypes = new Set<ConnectionDomain.ConnectionData['type']>()

  for (const { type } of connections) {
    if (seenTypes.has(type)) {
      duplicateTypes.add(type)
      continue
    }

    seenTypes.add(type)
  }

  if (duplicateTypes.size === 0) {
    return
  }

  throw new ValidationError(
    `Duplicate connection types are not allowed: ${Array.from(duplicateTypes).join(', ')}`
  )
}

/**
 * Asserts the supplied connections include every connection type the EHR vendor requires.
 * The per-vendor requirement is resolved from the shared library so the API and the
 * front-end wizard stay in lock-step. Vendors without a declared requirement are unaffected.
 */
function assertRequiredConnectionTypes(
  ehrVendorId: string | undefined,
  presentTypes: ReadonlyArray<ConnectionDomain.ConnectionData['type']>
): void {
  const missingTypes = getMissingRequiredConnectionTypes(
    ehrVendorId,
    presentTypes
  )

  if (missingTypes.length === 0) {
    return
  }

  throw new ValidationError(
    `EHR vendor "${ehrVendorId}" requires the following connection type(s): ${missingTypes.join(', ')}`
  )
}

/**
 * Asserts an API connection carries the auth its EHR vendor requires (Athena: OAuth2 client
 * credentials). The per-vendor requirement is resolved from the shared library, like the
 * required connection types above, so the API and the front-end wizard stay in lock-step.
 * Vendors without a declared requirement keep the generic API connection model's freedom to
 * be unauthenticated.
 *
 * `allowOmittedAuth` covers partial updates of a connection that already exists: omitting
 * `auth` there means "leave the stored credentials alone", which is how the edit drawer saves
 * a base-URL change with the client secret locked. It never allows an explicit downgrade to
 * `{ type: 'none' }`, and it is false whenever the connection is about to be created, since
 * there are no stored credentials to fall back on.
 */
function assertApiConnectionAuthType(
  ehrVendorId: string | undefined,
  connection:
    | ConnectionDomain.ConnectionData
    | ConnectionDomain.ConnectionUpdateData,
  { allowOmittedAuth }: { allowOmittedAuth: boolean }
): void {
  const requiredAuthType = getRequiredApiAuthType(ehrVendorId)

  if (!requiredAuthType) {
    return
  }

  if (connection.type !== 'api' || connection.config.type !== 'api') {
    return
  }

  const auth = connection.config.auth

  if (!auth && allowOmittedAuth) {
    return
  }

  if (auth?.type === requiredAuthType) {
    return
  }

  throw new ValidationError(
    `${REQUIRED_API_AUTH_TYPE_LABELS[requiredAuthType]} authentication is required for EHR vendor "${ehrVendorId}"`
  )
}

/**
 * Create-time variant of the check above. A vendor that requires an API connection but did not
 * send one is reported by assertRequiredConnectionTypes, so a missing connection is not an
 * error here.
 */
function assertRequiredApiConnectionAuth(
  ehrVendorId: string | undefined,
  connections: ReadonlyArray<ConnectionDomain.ConnectionData>
): void {
  for (const connection of connections) {
    assertApiConnectionAuthType(ehrVendorId, connection, {
      allowOmittedAuth: false
    })
  }
}

function selectPrimaryConnectionId(
  connectionIds: ReadonlyArray<string>,
  connections: ReadonlyArray<Pick<ConnectionDomain.ConnectionData, 'type'>>
): string | undefined {
  const sqlConnectionIndex = connections.findIndex(
    connection => connection.type === 'sql'
  )

  if (sqlConnectionIndex >= 0) {
    return connectionIds[sqlConnectionIndex] ?? connectionIds[0]
  }

  return connectionIds[0]
}

export class OrganizationsController extends BaseEnvironment {
  private static readonly CONNECTION_DERIVED_SORT_FIELDS: readonly [
    'frequency',
    'last_processed_at',
    'database'
  ] = ['frequency', 'last_processed_at', 'database']

  /**
   * Coordinates organization CRUD flows, connection lifecycle operations,
   * and organization health/status normalization for API handlers.
   */
  /**
   * Public API Methods
   */

  /**
   * Retrieves a list of organizations from the data service.
   * Returns up to 1000 organization documents by default.
   */
  async getOrganizationList(
    requestId?: string,
    userId?: string
  ): Promise<OrganizationDomain.OrganizationList> {
    const result = await this.environment.dataService.getDocuments(
      this.appConfigEntity.getEsIndex('organizations'),
      // retrieve "all" organization by default - It fixes various bugs because of the default of 10 items...
      1000,
      requestId,
      userId
    )

    return result
  }

  /**
   * Retrieves detailed information for a specific organization by ID.
   * Validates the organization document structure and handles legacy error codes.
   */
  async getOrganizationDetails(
    orgId: string,
    requestId?: string,
    userId?: string
  ): Promise<OrganizationDomain.OrganizationSummaryGetResponse> {
    const orgDetails = await this.environment.dataService.getDocument(
      this.appConfigEntity.getEsIndex('organizations'),
      orgId,
      requestId,
      userId
    )

    // Add the ID to the organization properties and handle legacy error_code
    const rawOrgData: Record<string, unknown> = {
      id: orgId,
      ...orgDetails.properties
    }

    const organizationData = this._normalizeOrganizationForParsing(rawOrgData)

    // Safely parse the organization document using Zod schema
    const parseResult =
      OrganizationDomain.validators.OrganizationSchema.safeParse(
        organizationData
      )

    if (!parseResult.success) {
      this.logger.error({
        message: 'Invalid organization document structure',
        requestId,
        userId,
        metadata: {
          orgId,
          validationErrors: parseResult.error.issues,
          rawData: organizationData
        }
      })
      throw new ValidationError(
        `Invalid organization document structure for ID ${orgId}`
      )
    }

    const normalizedOrganization = this._normalizeParsedOrganization(
      parseResult.data,
      rawOrgData
    )

    const [organizationSummary] = await this._buildOrganizationSummaries(
      [normalizedOrganization],
      requestId,
      userId
    )

    if (!organizationSummary) {
      throw new ValidationError(
        `Invalid organization summary response structure for ID ${orgId}`
      )
    }

    return organizationSummary
  }

  /**
   * Retrieves all organizations with enriched data including connections and EHR vendor information.
   * Detects orphaned connections and validates organization structure.
   * Returns organization summaries with full connection details.
   */
  async getAllOrganizations(
    requestId?: string,
    userId?: string
  ): Promise<OrganizationDomain.OrganizationSummaryGetResponse[]> {
    const organizations = await this.environment.dataService.getDocuments(
      this.appConfigEntity.getEsIndex('organizations'),
      // Quickfix: Increase limit to fetch all organizations to fix QA automation tests which are creating multiple organizations
      // Better fix: Implement pagination.
      10000,
      requestId,
      userId
    )

    const rawOrganizationDocs = (organizations?.docs ?? []).map(
      (doc: unknown) => this._toRawOrganizationDocument(doc)
    )

    const organizationDocs = this._parseOrganizationDocuments(
      rawOrganizationDocs,
      requestId,
      userId,
      'getAllOrganizations'
    )

    return this._buildOrganizationSummaries(organizationDocs, requestId, userId)
  }

  /**
   * Retrieves enriched organizations and applies ListParams filtering, sorting,
   * and offset pagination. This keeps organizations-specific enrichment logic
   * while supporting generic table filters.
   *
   * Note: Connection-derived sort fields (frequency, database, last_processed_at)
   * are aggregated across multiple indices (organizations + connections), so they
   * cannot be handled by a single-index Elasticsearch ListParams sort directly.
   */
  async getAllOrganizationsWithListParams(
    listParams: OrganizationDomain.OrganizationsGetListParams,
    requestId?: string,
    userId?: string
  ): Promise<OrganizationDomain.OrganizationsGetListResponse> {
    if (this._requiresConnectionDerivedSorting(listParams)) {
      return this._getAllOrganizationsWithDerivedSortListParams(
        listParams,
        requestId,
        userId
      )
    }

    const results =
      await this.environment.dataService.searchDocumentsByListParams(
        this.appConfigEntity.getEsIndex('organizations'),
        listParams,
        { requestId, userId }
      )

    const metadataOnly = results.parseHitsWithMetadata<{
      data: Record<string, unknown>[]
      metadata: OrganizationDomain.OrganizationsGetListResponse['metadata']
    }>(z.object({}).passthrough(), {
      strategy: 'filter'
    })

    const rawOrganizationDocs = results
      .getHits()
      .map(hit => this._toRawOrganizationDocument(hit._source, hit._id))

    const organizationDocs = this._parseOrganizationDocuments(
      rawOrganizationDocs,
      requestId,
      userId,
      'getAllOrganizationsWithListParams'
    )

    const data = await this._buildOrganizationSummaries(
      organizationDocs,
      requestId,
      userId
    )

    return {
      data,
      metadata: metadataOnly.metadata
    }
  }

  /**
   * Returns all organization IDs that reference the provided connection ID.
   * Supports both legacy `connection_id` and multi-connection `connection_ids` fields.
   */
  async getOrganizationIdsLinkedToConnection(
    connectionId: string,
    requestId?: string,
    userId?: string
  ): Promise<string[]> {
    const results = await this.environment.dataService.searchRawDocuments(
      this.appConfigEntity.getEsIndex('organizations'),
      {
        size: 10000,
        _source: ['id'],
        query: {
          bool: {
            should: [
              { term: { connection_id: connectionId } },
              { term: { connection_ids: connectionId } }
            ],
            minimum_should_match: 1
          }
        }
      },
      requestId,
      userId
    )

    const linkedOrganizationIds = Array.from(
      new Set(
        results.hits.hits
          .map(hit => hit._id)
          .filter(
            (organizationId): organizationId is string =>
              typeof organizationId === 'string' && organizationId.length > 0
          )
      )
    )

    this.logger.info({
      message: 'Resolved linked organizations for connection',
      requestId,
      userId,
      metadata: {
        connectionId,
        linkedOrganizationsCount: linkedOrganizationIds.length
      }
    })

    return linkedOrganizationIds
  }

  /**
   * Retrieves and validates all EHR vendor documents from the data service.
   */
  async getEHRVendors(
    requestId?: string,
    userId?: string
  ): Promise<EHRVendorDomain.EHRVendor[]> {
    const ehrVendors = await this.environment.dataService.getDocuments(
      'ehr_vendors',
      undefined,
      requestId,
      userId
    )

    // Safely parse and validate each EHR vendor document
    const validatedEHRVendors: EHRVendorDomain.EHRVendor[] = []
    for (const vendor of ehrVendors?.docs || []) {
      const parseResult =
        EHRVendorDomain.validators.EHRVendorSchema.safeParse(vendor)
      if (!parseResult.success) {
        this.logger.warn({
          message: 'Invalid EHR vendor document structure',
          requestId,
          userId,
          metadata: {
            vendorId: vendor?.id || 'unknown',
            validationErrors: parseResult.error.issues,
            rawData: vendor
          }
        })
        // Skip invalid vendors but continue processing others
        continue
      }
      validatedEHRVendors.push(parseResult.data)
    }

    return validatedEHRVendors
  }

  /**
   * Validates whether an EHR vendor exists by checking against the list of vendors.
   */
  async validateEHRVendorExists(
    ehrVendorId: string,
    requestId?: string,
    userId?: string
  ): Promise<boolean> {
    const ehrVendors = await this.getEHRVendors(requestId, userId)
    return ehrVendors.some(vendor => vendor.id === ehrVendorId)
  }

  /**
   * Checks if a connection exists using retry logic with exponential backoff.
   * Handles Elasticsearch refresh delays after create/update operations.
   */
  async connectionExists(
    connectionId: string,
    requestId?: string,
    userId?: string,
    retries = 0,
    maxRetries = 3,
    delayMs = 100
  ): Promise<boolean> {
    try {
      await this.environment.ehrConnectionService.getConnectionById(
        connectionId,
        requestId,
        userId
      )
      return true
    } catch (error) {
      // If connection not found and we have retries left, wait and try again
      // This handles Elasticsearch refresh delays after create/update
      if (retries < maxRetries) {
        await new Promise(resolve => setTimeout(resolve, delayMs))
        return this.connectionExists(
          connectionId,
          requestId,
          userId,
          retries + 1,
          maxRetries,
          delayMs * 2 // Exponential backoff
        )
      }
      // Connection not found after retries
      return false
    }
  }

  /**
   * Deletes an organization and its associated connection.
   * Continues with organization deletion even if connection deletion fails.
   */
  async deleteOrganization(
    orgId: string,
    requestId?: string,
    userId?: string
  ): Promise<OrganizationDomain.OrganizationDeleteResponse> {
    const orgDetails = await this.environment.dataService.getDocument(
      this.appConfigEntity.getEsIndex('organizations'),
      orgId,
      requestId,
      userId
    )

    const connectionIdsResult = Schemas.validators.organization
      .pick({ connection_ids: true })
      .safeParse(orgDetails.properties)

    const connectionIdSet = new Set<string>()
    if (connectionIdsResult.success) {
      for (const id of connectionIdsResult.data.connection_ids ?? []) {
        connectionIdSet.add(id)
      }
    }

    const connectionIdList = Array.from(connectionIdSet)

    // Remove org from schedulers first, before any destructive operations.
    // If this throws, no connection or org document has been touched yet.
    await this.environment.emailDigestController.removeOrganizationFromSchedulers(
      orgId,
      {
        requestId,
        userId
      }
    )

    // Delete all connections in parallel; org deletion continues even if some fail
    const deletionResults = await Promise.allSettled(
      connectionIdList.map(connectionId =>
        this.environment.ehrConnectionService.deleteConnection(
          connectionId,
          requestId,
          userId
        )
      )
    )

    const deletedConnectionIds: string[] = []
    const failedConnectionIds: string[] = []

    for (let i = 0; i < connectionIdList.length; i++) {
      const connectionId = connectionIdList[i]
      const result = deletionResults[i]

      if (result.status === 'fulfilled') {
        this.logger.info({
          message: 'Connection deleted successfully',
          requestId,
          userId,
          metadata: { orgId, connectionId }
        })
        deletedConnectionIds.push(connectionId)
      } else {
        this.logger.error({
          message: 'Error deleting connection',
          requestId,
          userId,
          metadata: {
            orgId,
            connectionId,
            error: getExceptionMessage(result.reason)
          }
        })
        failedConnectionIds.push(connectionId)
      }
    }

    // Delete the organization document
    await this.environment.dataService.deleteDocument(
      this.appConfigEntity.getEsIndex('organizations'),
      orgId,
      requestId,
      userId
    )

    this.logger.info({
      message: 'Organization deleted successfully',
      requestId,
      userId,
      metadata: {
        orgId,
        deletedConnectionIds,
        failedConnectionIds,
        deletedConnectionCount: deletedConnectionIds.length,
        failedConnectionCount: failedConnectionIds.length
      }
    })

    // Cleanup references to the deleted organization across the system (e.g. in contracts).
    // Keep this non-blocking, but handle async failures explicitly.
    void this.environment.organizationService
      .cleanupOrphanOrganizationReferences([orgId], { requestId, userId })
      .catch(cleanupError => {
        this.logger.error({
          message: 'Failed to clean up deleted organization references',
          requestId,
          userId,
          metadata: {
            orgId,
            error: getExceptionMessage(cleanupError)
          }
        })
      })

    const deleteResponse = {
      success: true,
      message:
        deletedConnectionIds.length > 0
          ? `Organization ${orgId} and connection${deletedConnectionIds.length > 1 ? 's' : ''} ${deletedConnectionIds.join(', ')} deleted successfully`
          : `Organization ${orgId} deleted successfully`
    }

    return deleteResponse
  }

  /**
   * Updates an organization with multiple connections (new format).
   * Supports partial updates and handles connection array management.
   * Validates each connection and handles orphaned references.
   */
  async updateOrganizationWithMultipleConnections(
    orgId: string,
    organizationData: Partial<OrganizationDomain.OrganizationUpdateRequestWithMultipleConnections>,
    requestId?: string,
    userId?: string
  ): Promise<OrganizationDomain.OrganizationUpdateResponse> {
    this.logger.info({
      message: 'Updating organization with multiple connections',
      requestId,
      userId,
      metadata: {
        orgId,
        providedFields: Object.keys(organizationData)
      }
    })

    // Validate the edit organization data (partial update supported)
    const validatedDataResult =
      OrganizationDomain.validators.OrganizationUpdateRequestSchemaWithMultipleConnections.safeParse(
        await validateOrganizationUpdate(
          this.environment,
          orgId,
          organizationData
        )
      )

    if (!validatedDataResult.success) {
      throw new ValidationError(
        `Invalid organization update request format: ${validatedDataResult.error.issues.map(issue => `${issue.path.join('.')}: ${issue.message}`).join(', ')}`
      )
    }

    const validatedData = validatedDataResult.data

    if (validatedData.ehr_vendor_id) {
      const isValidEHRVendor = await this.validateEHRVendorExists(
        validatedData.ehr_vendor_id,
        requestId,
        userId
      )

      if (!isValidEHRVendor) {
        throw new ValidationError('Invalid EHR vendor ID provided')
      }
    }

    // Get the organization to find its connection_ids
    const orgDetails = await this.environment.dataService.getDocument(
      this.appConfigEntity.getEsIndex('organizations'),
      orgId,
      requestId,
      userId
    )

    let connectionIds = normalizeOrganizationConnectionIds(
      orgDetails.properties.connection_ids
    )
    const reconciledConnectionIds: string[] = []

    // A partial update may not restate the vendor, so fall back to the stored one - the
    // vendor's auth requirement applies either way.
    const storedEhrVendorId = orgDetails.properties.ehr_vendor_id
    const effectiveEhrVendorId =
      validatedData.ehr_vendor_id ??
      (typeof storedEhrVendorId === 'string' ? storedEhrVendorId : undefined)

    // Handle connections updates if provided
    if (validatedData.connections) {
      if (validatedData.connections.length === 0) {
        throw new ValidationError('At least one connection is required')
      }

      this.logger.info({
        message: 'Updating multiple connections',
        requestId,
        userId,
        metadata: {
          orgId,
          existingConnectionCount: connectionIds.length,
          newConnectionCount: validatedData.connections.length,
          newConnectionTypes: validatedData.connections.map(c => c.type)
        }
      })

      const newConnectionIds: string[] = []

      // Process each connection in the update request
      for (let i = 0; i < validatedData.connections.length; i++) {
        const connectionData = validatedData.connections[i]
        const requestedConnectionId = normalizeConnectionId(connectionData.id)
        const resolvedConnectionId =
          requestedConnectionId && connectionIds.includes(requestedConnectionId)
            ? requestedConnectionId
            : connectionIds[i]
        const existingConnectionId = resolvedConnectionId
        const isExistingConnection = existingConnectionId
          ? await this.connectionExists(existingConnectionId, requestId, userId)
          : false

        // Same rule as create: an API-based vendor's connection may not be saved
        // unauthenticated. An existing connection may omit auth entirely (the stored
        // credentials are merged back in below), but may never downgrade it, and a
        // connection about to be created has nothing to merge from.
        assertApiConnectionAuthType(effectiveEhrVendorId, connectionData, {
          allowOmittedAuth: isExistingConnection
        })

        // API-type connections carry credentials under config.auth (bearer/basic/
        // oauth2/api key), never at config.password. Route existing api connection
        // updates through updateConnectionPartial, which merges in the stored
        // credentials rather than requiring them to be resent — an edit that leaves
        // the client secret locked sends auth without it. Connections that do not
        // exist yet fall through to the create path below, which requires the full
        // credential set (see hasRequiredConnectionCredentials).
        if (isExistingConnection && connectionData.type === 'api') {
          await this.environment.ehrConnectionService.updateConnectionPartial(
            existingConnectionId,
            connectionData,
            requestId,
            userId
          )

          newConnectionIds.push(existingConnectionId)
          reconciledConnectionIds.push(existingConnectionId)

          this.logger.info({
            message: 'Connection updated successfully',
            requestId,
            userId,
            metadata: {
              orgId,
              connectionId: existingConnectionId,
              connectionType: connectionData.type
            }
          })

          continue
        }

        // Skip connections whose credentials were not supplied - cannot update/create
        // without them. The stored connection at this slot, if any, is left untouched.
        if (!hasRequiredConnectionCredentials(connectionData)) {
          const preservedConnectionId = resolvedConnectionId

          this.logger.warn({
            message:
              'Skipping connection update/create - credentials required for EHR service',
            requestId,
            userId,
            metadata: {
              orgId,
              connectionType: connectionData.type,
              connectionIndex: i,
              preservedConnectionId
            }
          })

          if (preservedConnectionId) {
            newConnectionIds.push(preservedConnectionId)
          }

          continue
        }

        if (existingConnectionId) {
          if (isExistingConnection) {
            // Update existing connection
            await this.environment.ehrConnectionService.updateConnection(
              existingConnectionId,
              connectionData,
              requestId,
              userId
            )

            newConnectionIds.push(existingConnectionId)
            reconciledConnectionIds.push(existingConnectionId)

            this.logger.info({
              message: 'Connection updated successfully',
              requestId,
              userId,
              metadata: {
                orgId,
                connectionId: existingConnectionId,
                connectionType: connectionData.type
              }
            })
          } else {
            // Orphaned connection, create new one
            this.logger.warn({
              message: 'Orphaned connection reference, creating new connection',
              requestId,
              userId,
              metadata: {
                orgId,
                orphanedConnectionId: existingConnectionId
              }
            })

            const createResult =
              await this.environment.ehrConnectionService.createConnection(
                connectionData,
                requestId,
                userId
              )
            newConnectionIds.push(createResult.id)
            reconciledConnectionIds.push(createResult.id)

            this.logger.info({
              message: 'Connection created (replaced orphaned reference)',
              requestId,
              userId,
              metadata: {
                orgId,
                newConnectionId: createResult.id,
                oldConnectionId: existingConnectionId
              }
            })
          }
        } else {
          // No existing connection at this index, create new one
          const createResult =
            await this.environment.ehrConnectionService.createConnection(
              connectionData,
              requestId,
              userId
            )
          newConnectionIds.push(createResult.id)
          reconciledConnectionIds.push(createResult.id)

          this.logger.info({
            message: 'New connection created',
            requestId,
            userId,
            metadata: {
              orgId,
              connectionId: createResult.id,
              connectionType: connectionData.type
            }
          })
        }
      }

      connectionIds = newConnectionIds
    }

    // Fetch existing organization to merge with updates
    const existingOrg = await this.getOrganizationDetails(
      orgId,
      requestId,
      userId
    )
    const fallbackPrimaryConnectionId =
      normalizeConnectionId(existingOrg.connection_id) ?? connectionIds[0]
    const primaryConnectionId =
      validatedData.connections !== undefined
        ? (selectPrimaryConnectionId(
            connectionIds,
            validatedData.connections
          ) ?? fallbackPrimaryConnectionId)
        : fallbackPrimaryConnectionId

    // Connections were created/updated above - test the org's full current
    // connection set now so the write below never carries over a stale
    // status. Otherwise bad credentials (e.g. a NextGen file share) would
    // show as Healthy from the old status until the next 15-minute cron sweep.
    // This is the org's only test round: the recompute further down skips this
    // org precisely because the status was already derived here.
    let freshConnectionStatus: OrganizationDomain.OrganizationStatus | undefined
    if (reconciledConnectionIds.length > 0) {
      const connectionTestResults =
        await this.environment.connectionController.testOrganizationConnections(
          orgId,
          connectionIds,
          requestId,
          userId
        )
      freshConnectionStatus = allConnectionTestsSucceeded(connectionTestResults)
        ? 'healthy'
        : 'error'
    }

    // Merge existing data with validated updates (ContractsController pattern)
    // Use destructuring to exclude 'connections' field which isn't part of Organization schema
    const existingOrgDocument = { ...existingOrg }
    Reflect.deleteProperty(existingOrgDocument, 'connections')
    Reflect.deleteProperty(existingOrgDocument, 'connection')
    Reflect.deleteProperty(existingOrgDocument, 'ehr_vendor_name')
    if (freshConnectionStatus) {
      // Don't let a stale error_code from a previously unhealthy org leak
      // through when the fresh test now says the org is healthy.
      Reflect.deleteProperty(existingOrgDocument, 'error_code')
    }

    const { connections: requestConnections, ...organizationUpdate } = {
      ...existingOrgDocument,
      ...validatedData,
      id: orgId,
      updated_at: new Date().toISOString(),
      ...(freshConnectionStatus && {
        status: freshConnectionStatus,
        ...(freshConnectionStatus === 'error' && {
          error_code: 'connection_failed'
        })
      }),
      ...(validatedData.connections !== undefined && {
        // Keep the legacy scalar hand-off in sync with the primary connection
        // so unmodified downstream services can still resolve a configured org.
        connection_id: primaryConnectionId,
        connection_ids: connectionIds
      })
    }

    // Update the organization document
    await this.environment.dataService.createOrUpdateDocument(
      this.appConfigEntity.getEsIndex('organizations'),
      orgId,
      organizationUpdate,
      requestId,
      userId
    )

    this.logger.info({
      message: 'Organization with multiple connections updated successfully',
      requestId,
      userId,
      metadata: {
        orgId,
        updatedFields: Object.keys(organizationUpdate),
        connectionIds
      }
    })

    if (reconciledConnectionIds.length > 0) {
      // Other organizations sharing these connections still need recomputing,
      // but this one does not: its status above came from a fresh test of the
      // very same connections, and repeating it here would double the number
      // of connection tests in a single request.
      await this.environment.connectionController.recomputeOrganizationsLinkedToConnections(
        reconciledConnectionIds,
        requestId,
        userId,
        freshConnectionStatus ? [] : [orgId],
        freshConnectionStatus ? [orgId] : []
      )
    }

    // Return the updated organization with full connection details
    const updatedOrg = await this.getOrganizationDetails(
      orgId,
      requestId,
      userId
    )

    // Keep update responses narrow and stable. Callers can fetch connection
    // details separately using connection_ids if needed.
    const baseMultiUpdateResponse = {
      id: updatedOrg.id,
      name: updatedOrg.name,
      description: updatedOrg.description,
      ehr_vendor_id: updatedOrg.ehr_vendor_id,
      connection_id: primaryConnectionId,
      connection_ids: connectionIds,
      administrators: updatedOrg.administrators,
      notes: updatedOrg.notes,
      created_at: updatedOrg.created_at ?? new Date(0).toISOString(),
      updated_at: updatedOrg.updated_at ?? new Date().toISOString()
    }
    const response: OrganizationDomain.OrganizationUpdateResponse =
      updatedOrg.status === 'error'
        ? {
            ...baseMultiUpdateResponse,
            status: 'error',
            error_code:
              'error_code' in updatedOrg
                ? updatedOrg.error_code
                : 'backend_error'
          }
        : { ...baseMultiUpdateResponse, status: updatedOrg.status }

    return response
  }

  /**
   * Creates a new organization with multiple connections (new format).
   * Creates connections sequentially, validates data, and stores organization.
   * Includes automatic rollback of all connections on failure.
   */
  async createOrganizationWithMultipleConnections(
    organizationData: OrganizationDomain.OrganizationCreateRequestWithMultipleConnections,
    requestId?: string,
    userId?: string
  ): Promise<OrganizationDomain.OrganizationCreateResponse> {
    this.logger.info({
      message: 'Creating organization with multiple connections',
      requestId,
      userId,
      metadata: {
        organizationName: organizationData.name,
        connectionCount: organizationData.connections.length
      }
    })

    // Validate the organization data including duplicate name checking
    const validatedData = await validateCreateOrganizationMultipleConnections(
      this.environment,
      organizationData
    )

    if (validatedData.connections.length === 0) {
      throw new ValidationError('At least one connection is required')
    }

    assertUniqueConnectionTypes(validatedData.connections)

    // Enforce the vendor's required connection types (e.g. nextgen requires SQL + SMB).
    // Shared with the front-end wizard so both sides agree on what each system needs.
    assertRequiredConnectionTypes(
      validatedData.ehr_vendor_id,
      validatedData.connections.map(connection => connection.type)
    )
    assertRequiredApiConnectionAuth(
      validatedData.ehr_vendor_id,
      validatedData.connections
    )

    // Validate EHR vendor exists
    const isValidEHRVendor = await this.validateEHRVendorExists(
      validatedData.ehr_vendor_id,
      requestId,
      userId
    )

    if (!isValidEHRVendor) {
      throw new ValidationError('Invalid EHR vendor ID provided')
    }

    const connectionIds: string[] = []

    try {
      this.logger.info({
        message: 'Creating multiple connections',
        requestId,
        userId,
        metadata: {
          orgName: validatedData.name,
          connectionCount: validatedData.connections.length,
          connectionTypes: validatedData.connections.map(c => c.type)
        }
      })

      // Create all connections in sequence (not parallel) to avoid race conditions
      for (const connectionData of validatedData.connections) {
        const createResult =
          await this.environment.ehrConnectionService.createConnection(
            connectionData,
            requestId,
            userId
          )
        connectionIds.push(createResult.id)

        this.logger.info({
          message: 'Connection created',
          requestId,
          userId,
          metadata: {
            connectionId: createResult.id,
            connectionType: connectionData.type
          }
        })
      }

      const primaryConnectionId = selectPrimaryConnectionId(
        connectionIds,
        validatedData.connections
      )

      // Test the newly created connections before ever calling the org
      // "healthy" — otherwise bad credentials (e.g. a NextGen file share)
      // would show as Healthy until the next 15-minute cron sweep. The org
      // doesn't exist in ES yet, so this uses the org-independent
      // POST /test-connection (config-based) rather than testConnectionbyId,
      // which requires an already-persisted org.
      //
      // Passwords in `validatedData.connections` are already plaintext
      // (decoded by validateCreateOrganizationMultipleConnections for the
      // gateway-facing createConnection call). Re-encode to base64 so
      // testConnection's decode step yields the original plaintext instead
      // of double-decoding into garbage.
      const connectionTestResults = await Promise.allSettled(
        validatedData.connections.map(connectionData =>
          this.environment.ehrConnectionService.testConnection(
            encodeConnectionPasswordForTestConnection(connectionData),
            requestId,
            userId
          )
        )
      )
      const organizationStatus: OrganizationDomain.OrganizationStatus =
        allConnectionTestsSucceeded(connectionTestResults) ? 'healthy' : 'error'

      // Keep the legacy scalar hand-off in sync with the primary connection
      // while preserving the multi-connection array as the canonical shape.
      const now = new Date().toISOString()
      const organization = {
        name: validatedData.name.toLowerCase(),
        description: validatedData.description || '',
        connection_id: primaryConnectionId,
        connection_ids: connectionIds,
        ehr_vendor_id: validatedData.ehr_vendor_id,
        administrators: validatedData.administrators,
        updated_at: now,
        created_at: now,
        status: organizationStatus,
        // An 'error' status without this code does not survive a read: the
        // summary builder clears any persisted error whose code is not
        // 'connection_failed' (see _buildOrganizationSummaries), so the org
        // would report Healthy again on the very next GET.
        ...(organizationStatus === 'error' && {
          error_code: 'connection_failed' as const
        }),
        notes: validatedData.notes ?? false
      }

      const result = await this.environment.dataService.createDocument(
        this.appConfigEntity.getEsIndex('organizations'),
        organization,
        requestId,
        userId
      )

      this.logger.info({
        message: 'Organization created with multiple connections',
        requestId,
        userId,
        metadata: {
          organizationId: result.doc_id,
          connectionIds: connectionIds,
          name: validatedData.name
        }
      })

      // Keep create responses narrow and stable. Callers can fetch connection
      // details separately using connection_ids if needed.
      const response: OrganizationDomain.OrganizationCreateResponse = {
        id: result.doc_id,
        name: organization.name,
        description: organization.description,
        ehr_vendor_id: organization.ehr_vendor_id,
        connection_id: primaryConnectionId,
        connection_ids: connectionIds,
        administrators: organization.administrators,
        notes: organization.notes,
        status: organization.status,
        ...('error_code' in organization && {
          error_code: organization.error_code
        }),
        created_at: organization.created_at,
        updated_at: organization.updated_at
      }

      return response
    } catch (error) {
      this.logger.error({
        message: 'Failed to create organization with multiple connections',
        requestId,
        userId,
        metadata: {
          error: getExceptionMessage(error),
          organizationName: validatedData.name,
          createdConnectionIds: connectionIds
        }
      })

      // Rollback: Delete any created connections
      if (connectionIds.length > 0) {
        this.logger.info({
          message: 'Rolling back created connections',
          requestId,
          userId,
          metadata: { connectionIds }
        })

        for (const id of connectionIds) {
          try {
            await this.environment.ehrConnectionService.deleteConnection(
              id,
              requestId,
              userId
            )
          } catch (rollbackError) {
            this.logger.error({
              message: 'Failed to rollback connection',
              requestId,
              userId,
              metadata: {
                connectionId: id,
                error: getExceptionMessage(rollbackError)
              }
            })
          }
        }
      }

      throw error
    }
  }

  /**
   * Checks all organizations for error status.
   * Returns counts of total organizations and those with errors.
   */
  async checkOrganizationsStatus(
    requestId?: string,
    userId?: string
  ): Promise<OrganizationDomain.OrganizationStatusCheckResponse> {
    this.logger.info({
      message: 'Checking organizations status for errors',
      requestId,
      userId
    })

    // Use getAllOrganizations to ensure consistent logic with orphaned connection detection
    const organizations = await this.getAllOrganizations(requestId, userId)

    const totalOrganizations = organizations.length

    // Count organizations with status "error" (case-insensitive)
    // This includes organizations with orphaned connections that getAllOrganizations marks as error
    const errorCount = organizations.filter(org => {
      const status = org.status
      return (
        status && typeof status === 'string' && status.toLowerCase() === 'error'
      )
    }).length

    const hasErrors = errorCount > 0

    this.logger.info({
      message: 'Organizations status check completed',
      requestId,
      userId,
      metadata: {
        totalOrganizations,
        errorCount,
        hasErrors
      }
    })

    // Safely parse the status check response using Zod schema
    const statusResponse = {
      hasErrors,
      errorCount,
      totalOrganizations
    }

    return statusResponse
  }

  /**
   * Updates the notes settings for an organization.
   * Enables or disables EHR notes for the specified organization.
   */
  async claimNotes(
    organizationId: string,
    body: OrganizationDomain.OrganizationEhrNotesGetRequest,
    requestId?: string,
    userId?: string
  ): Promise<OrganizationDomain.OrganizationEhrNotesGetResponse> {
    const results =
      OrganizationDomain.validators.OrganizationEhrNotesGetRequestSchema.safeParse(
        body
      )

    if (!results.success) {
      throw new ValidationError('Invalid request body')
    }

    // Checks if org exist, if not an error (404) is thrown
    await this.environment.dataService.getDocument(
      'organizations',
      organizationId,
      requestId,
      userId
    )

    // Update the notes boolean
    await this.environment.dataService.createOrUpdateDocument(
      'organizations',
      organizationId,
      { notes: results.data.enabled },
      requestId,
      userId
    )

    this.logger.info({
      message: `Successfully set notes to ${results.data.enabled} for organization ${organizationId}`,
      requestId,
      userId,
      metadata: { organizationId }
    })

    const response =
      OrganizationDomain.validators.OrganizationEhrNotesGetResponseSchema.parse(
        {
          organizationId,
          notesEnabled: results.data.enabled
        }
      )

    return response
  }

  /**
   * Updates an organization's status in ES based on a manual connection test result.
   * Called by ConnectionController after testConnection/testConnectionById/testConnectionWithPartialUpdate
   * when an orgId is provided in the request. Errors are swallowed by the caller.
   */
  async updateOrganizationConnectionTestStatus(
    orgId: string,
    success: boolean,
    requestId?: string,
    userId?: string,
    testedConnectionId?: string
  ): Promise<void> {
    // Verify org exists and parse connection IDs from the typed document.
    const org = await this.getOrganizationDetails(orgId, requestId, userId)

    const connectionIds = Array.from(new Set(org.connection_ids ?? []))

    const hasErroredConnection =
      success && connectionIds.length > 0
        ? await this._hasErroredConnections(
            orgId,
            connectionIds,
            requestId,
            userId,
            testedConnectionId
          )
        : false

    await this.persistOrganizationConnectionStatus(
      orgId,
      success && !hasErroredConnection,
      requestId,
      userId
    )

    const status = success && !hasErroredConnection ? 'healthy' : 'error'

    this.logger.info({
      message: 'Updated organization status from connection test result',
      requestId,
      userId,
      metadata: {
        orgId,
        success,
        status,
        hasErroredConnection,
        checkedConnectionIds: connectionIds
      }
    })
  }

  async persistOrganizationConnectionStatus(
    orgId: string,
    success: boolean,
    requestId?: string,
    userId?: string
  ): Promise<void> {
    const updatedAt = new Date().toISOString()
    const status = success ? 'healthy' : 'error'

    await this.environment.dataService.updateByQueryDocuments(
      this.appConfigEntity.getEsIndex('organizations'),
      {
        query: {
          ids: {
            values: [orgId]
          }
        },
        script: {
          source:
            status === 'healthy'
              ? 'ctx._source.status = params.status; ctx._source.updated_at = params.updated_at; ctx._source.remove("error_code")'
              : 'ctx._source.status = params.status; ctx._source.updated_at = params.updated_at; ctx._source.error_code = params.error_code',
          params:
            status === 'healthy'
              ? {
                  status,
                  updated_at: updatedAt
                }
              : {
                  status,
                  updated_at: updatedAt,
                  error_code: 'connection_failed'
                }
        }
      },
      requestId,
      userId
    )
  }

  /**
   * Removes the given email from the `administrators` array of every organization
   * that lists it. Called when a user's role is changed away from `role_admin` so
   * the stored org documents stay in sync and health checks reflect reality.
   *
   * Non-blocking by design — callers fire-and-forget this via `void` so that a
   * transient ES error never fails the user-update response.
   */
  async removeNonAdminFromOrganizations(
    email: string,
    requestId?: string,
    userId?: string
  ): Promise<void> {
    const normalizedEmail = email.toLowerCase()
    try {
      // Single updateByQuery: find all orgs listing this email in administrators
      // and remove it in-place with a Painless script. Mirrors the pattern used
      // in EmailDigestController — no pre-search step needed.
      await this.environment.dataService.updateByQueryDocuments(
        this.appConfigEntity.getEsIndex('organizations'),
        {
          query: { term: { administrators: normalizedEmail } },
          script: {
            source:
              'if (ctx._source.administrators != null) { ' +
              '  ctx._source.administrators.removeIf(a -> a == params.email); ' +
              '  if (ctx._source.administrators.isEmpty()) { ' +
              "    ctx._source.status = 'error'; " +
              '  } ' +
              '} ' +
              'ctx._source.updated_at = params.updated_at;',
            params: {
              email: normalizedEmail,
              updated_at: new Date().toISOString()
            }
          }
        },
        requestId,
        userId
      )

      this.logger.info({
        message:
          'Removed demoted admin from organization administrators arrays',
        requestId,
        userId,
        metadata: { email: normalizedEmail }
      })
    } catch (error: unknown) {
      this.logger.warn({
        message:
          'Failed to remove demoted admin from organizations — organizations may show stale administrators',
        requestId,
        userId,
        metadata: { email: normalizedEmail, error: getExceptionMessage(error) }
      })
    }
  }

  /**
   * Private Implementation
   */

  /**
   * Tests sibling connections (excluding the just-tested one) and returns true
   * if any fail or cannot be tested.
   */
  private async _hasErroredConnections(
    orgId: string,
    connectionIds: string[],
    requestId?: string,
    userId?: string,
    testedConnectionId?: string
  ): Promise<boolean> {
    const idsToCheck = testedConnectionId
      ? connectionIds.filter(id => id !== testedConnectionId)
      : connectionIds

    if (idsToCheck.length === 0) {
      return false
    }

    const connectionResults =
      await this.environment.connectionController.testOrganizationConnections(
        orgId,
        idsToCheck,
        requestId,
        userId
      )

    return connectionResults.some((result, index) => {
      const connectionId = idsToCheck[index]

      if (result.status === 'rejected') {
        this.logger.warn({
          message:
            'Connection test failed while evaluating organization test status',
          requestId,
          userId,
          metadata: {
            connectionId,
            error: getExceptionMessage(result.reason)
          }
        })
        return true
      }

      return !result.value.success
    })
  }

  /**
   * Strips stale error_code from non-error documents and fills in a default
   * error_code for legacy error documents that are missing one.
   */
  private _normalizeOrganizationForParsing(
    rawOrgData: Record<string, unknown>
  ): Record<string, unknown> {
    const rawOrgNormalized = { ...rawOrgData }

    // Strip any stale error_code for non-error orgs before parsing
    // (partial ES updates may leave error_code from a previous error state)
    if (rawOrgNormalized.status !== 'error') {
      delete rawOrgNormalized.error_code
      return rawOrgNormalized
    }

    // For legacy documents with status='error' but no error_code, add default
    if (!rawOrgNormalized.error_code) {
      return { ...rawOrgNormalized, error_code: 'backend_error' }
    }

    return rawOrgNormalized
  }

  /**
   * Parses organization documents with normalization and schema validation.
   * Invalid documents are logged and excluded from downstream processing.
   */

  private _parseOrganizationDocuments(
    rawDocs: Record<string, unknown>[],
    requestId?: string,
    userId?: string,
    source = 'organizations'
  ): OrganizationDomain.OrganizationGetResponse[] {
    const organizationDocs: OrganizationDomain.OrganizationGetResponse[] = []

    for (const rawDoc of rawDocs) {
      const organizationData = this._normalizeOrganizationForParsing(rawDoc)

      const parseResult =
        OrganizationDomain.validators.OrganizationSchema.safeParse(
          organizationData
        )

      if (!parseResult.success) {
        this.logger.warn({
          message: 'Invalid organization document structure',
          requestId,
          userId,
          metadata: {
            source,
            docId:
              typeof rawDoc.id === 'string'
                ? rawDoc.id
                : typeof rawDoc._id === 'string'
                  ? rawDoc._id
                  : 'unknown',
            validationErrors: parseResult.error.issues,
            rawData: organizationData
          }
        })
        continue
      }

      organizationDocs.push(
        this._normalizeParsedOrganization(parseResult.data, rawDoc)
      )
    }

    return organizationDocs
  }

  /**
   * Removes generated placeholder defaults from parsed organization data when
   * the source document did not actually contain those optional fields.
   */
  private _normalizeParsedOrganization(
    organization: OrganizationDomain.OrganizationGetResponse,
    rawOrgData: Record<string, unknown>
  ): OrganizationDomain.OrganizationGetResponse {
    const hasExplicitConnectionId =
      typeof rawOrgData.connection_id === 'string' &&
      rawOrgData.connection_id.trim().length > 0

    if (
      hasExplicitConnectionId ||
      organization.connection_id !== 'connection_id'
    ) {
      return organization
    }

    const normalizedOrganization = { ...organization }

    Reflect.deleteProperty(normalizedOrganization, 'connection_id')

    return normalizedOrganization
  }

  /**
   * Enriches organizations with vendor and connection data, then builds
   * schema-validated organization summary responses.
   */

  private async _buildOrganizationSummaries(
    organizationDocs: OrganizationDomain.OrganizationGetResponse[],
    requestId?: string,
    userId?: string
  ): Promise<OrganizationDomain.OrganizationSummaryGetResponse[]> {
    // Fetch EHR vendors to populate ehr_vendor_name in organization summaries
    const ehrVendorsMap = new Map<string, string>()
    try {
      const ehrVendors = await this.getEHRVendors(requestId, userId)
      for (const vendor of ehrVendors) {
        ehrVendorsMap.set(vendor.id, vendor.name)
      }
    } catch (error: unknown) {
      this.logger.warn({
        message: 'Could not fetch EHR vendors for organization enrichment',
        requestId,
        userId,
        metadata: {
          error: getExceptionMessage(error)
        }
      })
    }

    const allConnectionIds = new Set<string>()
    for (const org of organizationDocs) {
      if (org.connection_ids && Array.isArray(org.connection_ids)) {
        org.connection_ids.forEach((id: string) => {
          allConnectionIds.add(id)
        })
      }
    }

    this.logger.info({
      message: 'Fetching connections',
      requestId,
      userId,
      metadata: {
        totalOrganizations: organizationDocs.length,
        uniqueConnectionIds: allConnectionIds.size,
        ehrVendorsCount: ehrVendorsMap.size
      }
    })

    // Resolve connections through the connection manager rather than reading the
    // raw connections index directly. The manager is the single source of truth
    // and honours the persistence feature flag (relational-data vs
    // Elasticsearch), so connections are found wherever they actually live. The
    // service de-duplicates and batches IDs so no request can silently truncate.
    const idArray = Array.from(allConnectionIds)
    const connections =
      await this.environment.ehrConnectionService.getConnectionsByIds(
        idArray,
        requestId,
        userId
      )

    const connectionsMap = new Map<
      string,
      ConnectionDomain.ConnectionGetResponse
    >()
    for (const connection of connections) {
      const parseResult =
        ConnectionDomain.validators.ConnectionGetResponseSchema.safeParse(
          connection
        )
      if (parseResult.success && parseResult.data.id) {
        connectionsMap.set(parseResult.data.id, parseResult.data)
      } else {
        this.logger.warn({
          message: 'Could not parse connection from connection manager',
          requestId,
          userId,
          metadata: { connectionId: connection.id }
        })
      }
    }

    // Transform to OrganizationSummaryResponse format and validate each response
    const organizationSummaries: OrganizationDomain.OrganizationSummaryGetResponse[] =
      []
    for (const org of organizationDocs) {
      const orgData = org

      let connections: ConnectionDomain.ConnectionGetResponse[] | undefined
      let connectionIds: string[] | undefined
      let hasOrphanedConnection = false

      if (orgData.connection_ids && Array.isArray(orgData.connection_ids)) {
        connectionIds = orgData.connection_ids
        connections = []
        const orphanedIds: string[] = []

        for (const id of connectionIds) {
          const conn = connectionsMap.get(id)
          if (conn) {
            connections.push(conn)
          } else {
            orphanedIds.push(id)
          }
        }

        // Mark as orphaned if ANY connection is missing
        if (orphanedIds.length > 0) {
          hasOrphanedConnection = true
          this.logger.warn({
            message: 'Orphaned connection IDs detected in multi-connection org',
            requestId,
            userId,
            metadata: {
              orgId: org.id,
              orphanedIds,
              totalConnectionIds: connectionIds.length
            }
          })
        }
      }

      // Perform validation checks to determine status and error_code
      const hasMissingAdministrators =
        !org.administrators || org.administrators.length === 0
      const hasInvalidVendor =
        org.ehr_vendor_id && !ehrVendorsMap.has(org.ehr_vendor_id)

      // Determine status and error_code based on validation checks
      let status: OrganizationDomain.OrganizationStatus =
        org.status || 'unknown'
      let error_code: OrganizationDomain.OrganizationErrorCode | undefined

      // Check for error conditions (in priority order)
      if (hasOrphanedConnection) {
        status = 'error'
        error_code = 'orphaned_connection'
        this.logger.warn({
          message:
            'Connection not found for organization - orphaned reference detected',
          requestId,
          userId,
          metadata: {
            orgId: org.id,
            connectionIds: connectionIds,
            error_code
          }
        })
      } else if (hasMissingAdministrators) {
        status = 'error'
        error_code = 'missing_administrators'
        this.logger.warn({
          message: 'Organization has no administrators',
          requestId,
          userId,
          metadata: {
            orgId: org.id,
            error_code
          }
        })
      } else if (hasInvalidVendor) {
        status = 'error'
        error_code = 'invalid_vendor'
        this.logger.warn({
          message: 'Organization has invalid EHR vendor reference',
          requestId,
          userId,
          metadata: {
            orgId: org.id,
            ehrVendorId: org.ehr_vendor_id,
            error_code
          }
        })
      } else if (org.status === 'error') {
        // No current structural error conditions detected. Only clear error codes
        // that are derived from the checks above (e.g. missing_administrators,
        // orphaned_connection, invalid_vendor, backend_error set by the admin-removal
        // Painless script). Preserve connection_failed that is set by real connection
        // test failures and must only be cleared by a successful re-test via
        // updateOrganizationConnectionTestStatus.
        if (org.error_code !== 'connection_failed') {
          status = 'healthy'
        } else {
          error_code = org.error_code
        }
      }

      const summaryData = {
        id: org.id,
        name: org.name,
        description: org.description,
        ehr_vendor_id: org.ehr_vendor_id,
        // Include EHR vendor name for frontend convenience (eliminates need for separate vendor lookup)
        ehr_vendor_name: ehrVendorsMap.get(org.ehr_vendor_id),
        // Include connection_ids for multi-connection orgs
        ...(connectionIds && { connection_ids: connectionIds }),
        administrators: org.administrators || [],
        notes: org.notes || false,
        // Provide default timestamps for legacy documents that may not have them
        created_at: org.created_at ?? new Date(0).toISOString(),
        updated_at: org.updated_at ?? new Date().toISOString(),
        // Include all connections array for multi-connection orgs
        ...(connections && connections.length > 0 && { connections }),
        status,
        ...(status === 'error'
          ? { error_code: error_code ?? 'backend_error' }
          : {})
      }

      // Safely parse the summary response
      const summaryParseResult =
        OrganizationDomain.validators.OrganizationSummaryGetResponseSchema.safeParse(
          summaryData
        )
      if (!summaryParseResult.success) {
        this.logger.warn({
          message: 'Invalid organization summary response structure',
          requestId,
          userId,
          metadata: {
            orgId: org.id,
            validationErrors: summaryParseResult.error.issues,
            rawData: summaryData
          }
        })
        // Skip invalid summary responses but continue processing others
        continue
      }

      organizationSummaries.push(summaryParseResult.data)
    }

    return organizationSummaries
  }

  /**
   * Detects whether the requested sort includes any fields derived from
   * connection data that require post-enrichment sorting.
   */

  private _requiresConnectionDerivedSorting(
    listParams: OrganizationDomain.OrganizationsGetListParams
  ): boolean {
    return (listParams.sort ?? []).some(([field]) =>
      this._isConnectionDerivedSortField(field)
    )
  }

  /**
   * Applies ListParams semantics for connection-derived sort fields by fetching
   * filtered organizations, enriching connection data, then sorting + paginating.
   */
  private async _getAllOrganizationsWithDerivedSortListParams(
    listParams: OrganizationDomain.OrganizationsGetListParams,
    requestId?: string,
    userId?: string
  ): Promise<OrganizationDomain.OrganizationsGetListResponse> {
    const rawOrganizationDocs =
      await this._searchAllOrganizationsForDerivedSortFields(
        listParams,
        requestId,
        userId
      )

    const organizationDocs = this._parseOrganizationDocuments(
      rawOrganizationDocs,
      requestId,
      userId,
      'getAllOrganizationsWithListParams(derived-sort)'
    )

    const organizationSummaries = await this._buildOrganizationSummaries(
      organizationDocs,
      requestId,
      userId
    )

    const sortedSummaries = this._sortOrganizationSummariesByListParams(
      organizationSummaries,
      listParams.sort
    )

    const requestedPage = listParams.page ?? 1
    const requestedSize = listParams.size ?? 10
    const startIndex = Math.max(requestedPage - 1, 0) * requestedSize
    const pagedData = sortedSummaries.slice(
      startIndex,
      startIndex + requestedSize
    )
    const total = sortedSummaries.length

    return {
      data: pagedData,
      metadata: {
        pagination: {
          type: 'offset',
          page: requestedPage,
          size: Math.min(requestedSize, pagedData.length),
          total,
          totalPages: Math.ceil(total / requestedSize),
          hasMore: startIndex + pagedData.length < total
        },
        sort: listParams.sort,
        filter: listParams.filter,
        filterOr: listParams.filterOr
      }
    }
  }

  /**
   * Collects all filtered organization hits without sort so derived fields can
   * be sorted after enrichment.
   */
  private async _searchAllOrganizationsForDerivedSortFields(
    listParams: OrganizationDomain.OrganizationsGetListParams,
    requestId?: string,
    userId?: string
  ): Promise<Record<string, unknown>[]> {
    const fetchSize = 1000
    let page = 1
    let hasMore = true
    const rawOrganizationDocs: Record<string, unknown>[] = []

    while (hasMore) {
      const unsortedListParams: OrganizationDomain.OrganizationsGetListParams =
        {
          ...listParams,
          page,
          size: fetchSize,
          sort: undefined
        }

      const pageResults =
        await this.environment.dataService.searchDocumentsByListParams(
          this.appConfigEntity.getEsIndex('organizations'),
          unsortedListParams,
          { requestId, userId }
        )

      rawOrganizationDocs.push(
        ...pageResults
          .getHits()
          .map(hit => this._toRawOrganizationDocument(hit._source, hit._id))
      )

      hasMore = pageResults.getHasMore()
      page += 1
    }

    return rawOrganizationDocs
  }

  /**
   * Applies multi-column ListParams sorting over enriched organization summaries.
   */
  private _sortOrganizationSummariesByListParams(
    summaries: OrganizationDomain.OrganizationSummaryGetResponse[],
    sort: OrganizationDomain.OrganizationsGetListParams['sort']
  ): OrganizationDomain.OrganizationSummaryGetResponse[] {
    const sortEntries = sort ?? []

    if (sortEntries.length === 0) {
      return summaries
    }

    return [...summaries].sort((leftSummary, rightSummary) => {
      for (const [field, direction] of sortEntries) {
        const leftValue = this._getOrganizationSortValue(leftSummary, field)
        const rightValue = this._getOrganizationSortValue(rightSummary, field)

        const comparison = this._compareSortValues(leftValue, rightValue)
        if (comparison === 0) {
          continue
        }

        return direction === 'asc' ? comparison : -comparison
      }

      return leftSummary.id.localeCompare(rightSummary.id)
    })
  }

  /**
   * Resolves a sortable scalar value for a requested ListParams field.
   */
  private _getOrganizationSortValue(
    organization: OrganizationDomain.OrganizationSummaryGetResponse,
    field: string
  ): string | number {
    switch (field) {
      case 'name':
        return organization.name

      case 'ehr_vendor_id':
        return organization.ehr_vendor_id

      case 'updated_at':
        return this._toSortableTimestamp(organization.updated_at)

      case 'administrators':
        return (organization.administrators ?? []).join(', ')

      case 'description':
        return organization.description ?? ''

      case 'status':
        return organization.status ?? ''

      case 'frequency':
        return this._getSqlConnectionFromSummary(organization)?.frequency ?? ''

      case 'database': {
        const sqlConnection = this._getSqlConnectionFromSummary(organization)
        return sqlConnection?.config?.type === 'sql'
          ? (sqlConnection.config.database ?? '')
          : ''
      }

      case 'last_processed_at':
        return this._toSortableTimestamp(
          this._getSqlConnectionFromSummary(organization)?.last_processed_at
        )

      default:
        return ''
    }
  }

  /**
   * Returns the SQL connection used for SQL-derived grid fields.
   */
  private _getSqlConnectionFromSummary(
    organization: OrganizationDomain.OrganizationSummaryGetResponse
  ): ConnectionDomain.ConnectionGetResponse | undefined {
    const sqlConnectionFromArray = organization.connections?.find(
      connection => connection.type === 'sql'
    )

    if (sqlConnectionFromArray) {
      return sqlConnectionFromArray
    }

    return organization.connection?.type === 'sql'
      ? organization.connection
      : undefined
  }

  /**
   * Compares two normalized sortable values.
   */
  private _compareSortValues(
    leftValue: string | number,
    rightValue: string | number
  ): number {
    if (typeof leftValue === 'number' && typeof rightValue === 'number') {
      return leftValue - rightValue
    }

    return String(leftValue).localeCompare(String(rightValue), undefined, {
      sensitivity: 'base'
    })
  }

  /**
   * Converts optional ISO date strings to sortable timestamps.
   */
  private _toSortableTimestamp(value?: string | null): number {
    if (!value) {
      return 0
    }

    const timestamp = Date.parse(value)
    return Number.isNaN(timestamp) ? 0 : timestamp
  }

  /**
   * Returns true when a value is a non-null object.
   */

  private _isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null
  }

  /**
   * Normalizes raw documents into an object shape and ensures an `id` field
   * is set when one is available from the source or fallback id.
   */

  private _toRawOrganizationDocument(
    rawDoc: unknown,
    fallbackId?: string
  ): Record<string, unknown> {
    const source = this._isRecord(rawDoc) ? rawDoc : {}
    const sourceId =
      typeof source.id === 'string'
        ? source.id
        : typeof source._id === 'string'
          ? source._id
          : fallbackId

    return sourceId ? { id: sourceId, ...source } : { ...source }
  }

  /**
   * Type guard for fields that require connection-derived sorting.
   */

  private _isConnectionDerivedSortField(
    field: string
  ): field is (typeof OrganizationsController.CONNECTION_DERIVED_SORT_FIELDS)[number] {
    return OrganizationsController.CONNECTION_DERIVED_SORT_FIELDS.some(
      derivedField => derivedField === field
    )
  }
}
