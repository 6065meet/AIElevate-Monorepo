import {
  getExceptionMessage,
  ValidationError
} from '@/library-common-resources/errors/exceptions'
import { Schemas } from '@/library-common-resources/schemas'
import { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'
import { EHRVendorDomain } from '@/library-common-resources/validators/domains/EHRVendor'
import { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'
import {
  hasRequiredPassword,
  validateCreateOrganization,
  validateCreateOrganizationMultipleConnections,
  validateOrganizationUpdate
} from '../lib/routes-helper-functions'

export class OrganizationsController extends BaseEnvironment {
  /**
   * Retrieves a list of organizations from the data service.
   * Returns up to 1000 organization documents by default.
   */
  async getOrganizationList(): Promise<OrganizationDomain.OrganizationList> {
    const result = await this.environment.dataService.getDocuments(
      this.appConfigEntity.getEsIndex('organizations'),
      // retrieve "all" organization by default - It fixes various bugs because of the default of 10 items...
      1000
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
  ): Promise<OrganizationDomain.OrganizationGetResponse> {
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

    // For legacy documents with status='error' but no error_code, add default
    const organizationData =
      rawOrgData.status === 'error' && !rawOrgData.error_code
        ? { ...rawOrgData, error_code: 'backend_error' as const }
        : rawOrgData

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

    return parseResult.data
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

    // Safely parse and validate organization documents
    const organizationDocs: OrganizationDomain.OrganizationGetResponse[] = []
    for (const doc of organizations?.docs || []) {
      const rawOrgData: Record<string, unknown> = {
        id: doc.id || doc._id, // Use id or fallback to _id from the document
        ...doc
      }

      // For legacy documents with status='error' but no error_code, add default
      const organizationData =
        rawOrgData.status === 'error' && !rawOrgData.error_code
          ? { ...rawOrgData, error_code: 'backend_error' as const }
          : rawOrgData

      const parseResult =
        OrganizationDomain.validators.OrganizationSchema.safeParse(
          organizationData
        )
      if (!parseResult.success) {
        this.logger.warn({
          message:
            'Invalid organization document structure in getAllOrganizations',
          requestId,
          userId,
          metadata: {
            docId: doc.id || doc._id,
            validationErrors: parseResult.error.issues,
            rawData: organizationData
          }
        })
        // Skip invalid documents but continue processing others
        continue
      }
      organizationDocs.push(parseResult.data)
    }

    // Fetch EHR vendors to populate ehr_vendor_name in organization summaries
    const ehrVendorsMap = new Map<string, string>()
    try {
      const ehrVendors = await this.getEHRVendors(requestId, userId)
      for (const vendor of ehrVendors) {
        ehrVendorsMap.set(vendor.id, vendor.name)
      }
    } catch (error: any) {
      this.logger.warn({
        message: 'Could not fetch EHR vendors for organization enrichment',
        requestId,
        userId,
        metadata: {
          error: getExceptionMessage(error)
        }
      })
    }

    // Extract all unique connection IDs from both legacy (connection_id) and new (connection_ids) formats
    const allConnectionIds = new Set<string>()
    for (const org of organizationDocs) {
      const orgData = org

      // Handle new format: connection_ids array
      if (orgData.connection_ids && Array.isArray(orgData.connection_ids)) {
        orgData.connection_ids.forEach((id: string) => {
          allConnectionIds.add(id)
        })
      }

      // Handle legacy format: connection_id string
      if (org.connection_id) {
        allConnectionIds.add(org.connection_id)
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

    // Fetch all connections in batched ES ids queries so we handle any number of connection
    // IDs. Batch size matches ES max_result_window (10000) so this is a single request
    // in all realistic scenarios, with automatic overflow batching as a safety net.
    const CONNECTION_FETCH_BATCH_SIZE = 10000
    const idArray = Array.from(allConnectionIds)
    const idBatches: string[][] = []
    for (let i = 0; i < idArray.length; i += CONNECTION_FETCH_BATCH_SIZE) {
      idBatches.push(idArray.slice(i, i + CONNECTION_FETCH_BATCH_SIZE))
    }

    const batchResults = await Promise.all(
      idBatches.map(batchIds =>
        this.environment.dataService.searchRawDocuments(
          this.appConfigEntity.getEsIndex('connections'),
          { query: { ids: { values: batchIds } }, size: batchIds.length },
          requestId,
          userId
        )
      )
    )

    const connectionsMap = new Map<
      string,
      ConnectionDomain.ConnectionGetResponse
    >()
    for (const result of batchResults) {
      for (const hit of result.hits.hits) {
        const parseResult =
          ConnectionDomain.validators.ConnectionGetResponseSchema.safeParse(
            hit._source
          )
        if (parseResult.success) {
          connectionsMap.set(hit._id, parseResult.data)
        } else {
          this.logger.warn({
            message: 'Could not parse connection document from Elasticsearch',
            requestId,
            userId,
            metadata: { connectionId: hit._id }
          })
        }
      }
    }

    // Transform to OrganizationSummaryResponse format and validate each response
    const organizationSummaries: OrganizationDomain.OrganizationSummaryGetResponse[] =
      []
    for (const org of organizationDocs) {
      const orgData = org

      // Handle both legacy (connection_id) and new (connection_ids) formats
      let connection: ConnectionDomain.ConnectionGetResponse | undefined
      let connections: ConnectionDomain.ConnectionGetResponse[] | undefined
      let connectionIds: string[] | undefined
      let hasOrphanedConnection = false
      let primaryConnectionId: string | undefined

      if (orgData.connection_ids && Array.isArray(orgData.connection_ids)) {
        // Multi-connection format: fetch all connections and check for orphaned ones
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

        // Set primary connection: prefer first 'sql' connection for backwards compatibility,
        // fall back to the first connection in the array if no sql connection exists.
        const primaryConnection =
          connections.find(c => c.type === 'sql') ?? connections[0]
        connection = primaryConnection
        // Use the primary connection's ID for schema compatibility
        primaryConnectionId = primaryConnection?.id ?? connectionIds[0]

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
      } else if (org.connection_id) {
        // Legacy single connection format
        connection = connectionsMap.get(org.connection_id)
        primaryConnectionId = org.connection_id
        hasOrphanedConnection = !connection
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
            connectionId: org.connection_id,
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
      } else if (org.status === 'error' && !error_code) {
        // If org already has error status but no code, assume backend error
        status = 'error'
        error_code = 'backend_error'
      }

      const summaryData: OrganizationDomain.OrganizationSummaryGetResponse =
        status === 'error'
          ? {
              id: org.id,
              name: org.name,
              description: org.description,
              ehr_vendor_id: org.ehr_vendor_id,
              // Include EHR vendor name for frontend convenience (eliminates need for separate vendor lookup)
              ehr_vendor_name: ehrVendorsMap.get(org.ehr_vendor_id),
              // Include connection_id for backwards compatibility (optional field)
              ...(primaryConnectionId && {
                connection_id: primaryConnectionId
              }),
              // Include connection_ids for multi-connection orgs
              ...(connectionIds && { connection_ids: connectionIds }),
              administrators: org.administrators || [],
              notes: org.notes || false,
              status: 'error',
              error_code: error_code || 'backend_error',
              // Provide default timestamps for legacy documents that may not have them
              created_at: org.created_at ?? new Date(0).toISOString(),
              updated_at: org.updated_at ?? new Date().toISOString(),
              // Include single connection for backwards compatibility (password already masked)
              ...(connection && { connection }),
              // Include all connections array for multi-connection orgs
              ...(connections && connections.length > 0 && { connections })
            }
          : {
              id: org.id,
              name: org.name,
              description: org.description,
              ehr_vendor_id: org.ehr_vendor_id,
              // Include EHR vendor name for frontend convenience (eliminates need for separate vendor lookup)
              ehr_vendor_name: ehrVendorsMap.get(org.ehr_vendor_id),
              // Include connection_id for backwards compatibility (optional field)
              ...(primaryConnectionId && {
                connection_id: primaryConnectionId
              }),
              // Include connection_ids for multi-connection orgs
              ...(connectionIds && { connection_ids: connectionIds }),
              administrators: org.administrators || [],
              notes: org.notes || false,
              status,
              // Provide default timestamps for legacy documents that may not have them
              created_at: org.created_at ?? new Date(0).toISOString(),
              updated_at: org.updated_at ?? new Date().toISOString(),
              // Include single connection for backwards compatibility (password already masked)
              ...(connection && { connection }),
              // Include all connections array for multi-connection orgs
              ...(connections && connections.length > 0 && { connections })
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
   * Creates a new EHR connection and returns the connection ID.
   */
  async createConnection(
    organizationData: OrganizationDomain.OrganizationCreateRequest,
    requestId?: string,
    userId?: string
  ): Promise<string> {
    const createResult =
      await this.environment.ehrConnectionService.createConnection(
        organizationData.connection,
        requestId,
        userId
      )
    return createResult.id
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

    const results = Schemas.validators.organization
      .pick({ connection_id: true })
      .safeParse(orgDetails.properties)

    // Remove org from schedulers first, before any destructive operations.
    // If this throws, no connection or org document has been touched yet.
    await this.environment.emailDigestController.removeOrganizationFromSchedulers(
      orgId,
      {
        requestId,
        userId
      }
    )

    if (results.success) {
      this.logger.info({
        message: 'Deleting organization connection',
        requestId,
        userId,
        metadata: {
          orgId,
          connectionId: results.data.connection_id
        }
      })

      try {
        await this.environment.ehrConnectionService.deleteConnection(
          results.data.connection_id,
          requestId,
          userId
        )

        this.logger.info({
          message: 'Connection deleted successfully',
          requestId,
          userId,
          metadata: {
            orgId,
            connectionId: results.data.connection_id
          }
        })
      } catch (connectionError: any) {
        this.logger.error({
          message: 'Error deleting connection',
          requestId,
          userId,
          metadata: {
            orgId,
            connectionId: results.data.connection_id,
            error: getExceptionMessage(connectionError)
          }
        })
        // Continue with organization deletion even if connection deletion fails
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
        deletedConnection: results.data?.connection_id ? 'yes' : 'no'
      }
    })

    // Safely parse the delete response using Zod schema
    const deleteResponse = {
      success: true,
      message: `Organization ${orgId} ${results.data?.connection_id ? `and connection ${results.data?.connection_id}` : ''} deleted successfully`
    }

    return deleteResponse
  }

  /**
   * Updates an organization with a single connection (legacy format).
   * Handles connection creation, update, and orphaned connection replacement.
   * Includes retry logic to ensure Elasticsearch consistency.
   */
  async updateOrganization(
    orgId: string,
    organizationData: OrganizationDomain.OrganizationUpdateRequest,
    requestId?: string,
    userId?: string
  ): Promise<OrganizationDomain.OrganizationUpdateResponse> {
    this.logger.info({
      message: 'Updating organization (legacy single connection)',
      requestId,
      userId,
      metadata: {
        orgId
      }
    })

    // Validate the edit organization data
    const validatedData = (await validateOrganizationUpdate(
      this.environment,
      orgId,
      organizationData
    )) as OrganizationDomain.OrganizationUpdateRequest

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

    // Get the organization to find its connection_id
    const orgDetails = await this.environment.dataService.getDocument(
      this.appConfigEntity.getEsIndex('organizations'),
      orgId,
      requestId,
      userId
    )

    let connectionId = orgDetails.properties.connection_id

    // Only process connection updates if connection data is provided WITH password
    if (
      validatedData.connection &&
      hasRequiredPassword(validatedData.connection)
    ) {
      // Connection data is provided with password - check if existing connection exists or is orphaned
      if (connectionId) {
        const exists = await this.connectionExists(
          connectionId,
          requestId,
          userId
        )

        if (exists) {
          // Connection exists, update it
          await this.environment.ehrConnectionService.updateConnection(
            connectionId,
            validatedData.connection,
            requestId,
            userId
          )

          // Verify the connection is now searchable (handles Elasticsearch refresh delay)
          const isSearchable = await this.connectionExists(
            connectionId,
            requestId,
            userId,
            0, // Start with 0 retries
            5, // Allow more retries for verification
            50 // Shorter initial delay
          )

          // Additional delay to ensure Elasticsearch cluster-wide consistency
          // Even after getById succeeds, batch queries may hit different nodes/replicas
          if (isSearchable) {
            await new Promise(resolve => setTimeout(resolve, 200))
          }

          this.logger.info({
            message: 'Connection updated successfully',
            requestId,
            userId,
            metadata: {
              orgId,
              connectionId,
              searchableAfterUpdate: isSearchable
            }
          })
        } else {
          // Connection doesn't exist (orphaned reference), create a new one
          this.logger.warn({
            message:
              'Orphaned connection reference detected, creating new connection',
            requestId,
            userId,
            metadata: {
              orgId,
              orphanedConnectionId: connectionId
            }
          })
          const createResult =
            await this.environment.ehrConnectionService.createConnection(
              validatedData.connection,
              requestId,
              userId
            )
          connectionId = createResult.id

          // Verify the new connection is searchable (handles Elasticsearch refresh delay)
          const isSearchable = await this.connectionExists(
            connectionId,
            requestId,
            userId,
            0,
            5,
            50
          )

          // Additional delay to ensure Elasticsearch cluster-wide consistency
          if (isSearchable) {
            await new Promise(resolve => setTimeout(resolve, 200))
          }

          this.logger.info({
            message:
              'Connection created successfully (replaced orphaned reference)',
            requestId,
            userId,
            metadata: {
              orgId,
              newConnectionId: connectionId,
              oldConnectionId: orgDetails.properties.connection_id
            }
          })
        }
      } else {
        // Create new connection if organization has no connection_id
        const createResult =
          await this.environment.ehrConnectionService.createConnection(
            validatedData.connection,
            requestId,
            userId
          )
        connectionId = createResult.id

        // Verify the new connection is searchable (handles Elasticsearch refresh delay)
        await this.connectionExists(connectionId, requestId, userId, 0, 5, 50)

        this.logger.info({
          message: 'Connection created successfully',
          requestId,
          userId,
          metadata: {
            orgId,
            connectionId
          }
        })
      }
    } else {
      // No connection data provided in update - skip connection handling
      this.logger.debug({
        message:
          'No connection data provided in update, keeping existing connection_id',
        requestId,
        userId,
        metadata: {
          orgId,
          existingConnectionId: connectionId
        }
      })
    }

    // Prepare organization data for update
    const organizationUpdate: Partial<OrganizationDomain.OrganizationGetResponse> =
      {
        name: validatedData.name,
        description: validatedData.description,
        ehr_vendor_id: validatedData.ehr_vendor_id,
        administrators: validatedData.administrators,
        updated_at: new Date().toISOString()
      }

    // Include connection_id if we created a new connection, replaced an orphaned one, or cleared an orphaned reference
    if (connectionId !== orgDetails.properties.connection_id) {
      this.logger.info({
        message: connectionId
          ? 'Updating organization connection_id'
          : 'Clearing orphaned connection_id',
        requestId,
        userId,
        metadata: {
          orgId,
          oldConnectionId: orgDetails.properties.connection_id,
          newConnectionId: connectionId || 'none'
        }
      })
      organizationUpdate.connection_id = connectionId || undefined
    } else {
      this.logger.info({
        message: 'Connection ID not changed during update',
        requestId,
        userId,
        metadata: {
          orgId,
          connectionId,
          orgDetailsConnectionId: orgDetails.properties.connection_id,
          hasValidatedConnection: !!validatedData.connection
        }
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
      message: 'Organization updated successfully',
      requestId,
      userId,
      metadata: {
        orgId,
        name: validatedData.name
      }
    })

    // Trigger a post-update connection test to refresh backend connection error state
    // Non-blocking for update success: log warning on test failure and continue.
    if (connectionId) {
      try {
        await this.environment.ehrConnectionService.testConnectionbyId(
          connectionId,
          orgId,
          requestId,
          userId
        )
        this.logger.info({
          message: 'Post-update connection test completed',
          requestId,
          userId,
          metadata: {
            orgId,
            connectionId
          }
        })
      } catch (error: any) {
        this.logger.warn({
          message: 'Post-update connection test failed',
          requestId,
          userId,
          metadata: {
            orgId,
            connectionId,
            error: getExceptionMessage(error)
          }
        })
      }
    }

    // Return the organization with full connection details (if connection exists)
    const updatedOrg = await this.getOrganizationDetails(
      orgId,
      requestId,
      userId
    )

    let connection: ConnectionDomain.ConnectionGetResponse | undefined
    if (connectionId) {
      connection =
        await this.environment.ehrConnectionService.getConnectionById(
          connectionId,
          requestId,
          userId
        )
    }

    // Build response with proper discriminated union handling
    const response: OrganizationDomain.OrganizationUpdateResponse =
      updatedOrg.status === 'error'
        ? {
            id: updatedOrg.id,
            name: updatedOrg.name,
            description: updatedOrg.description,
            ehr_vendor_id: updatedOrg.ehr_vendor_id,
            connection_id: updatedOrg.connection_id,
            administrators: updatedOrg.administrators,
            notes: updatedOrg.notes,
            status: 'error',
            error_code:
              'error_code' in updatedOrg
                ? updatedOrg.error_code
                : 'backend_error',
            // Provide default timestamps for legacy documents that may not have them
            created_at: updatedOrg.created_at ?? new Date(0).toISOString(),
            updated_at: updatedOrg.updated_at ?? new Date().toISOString(),
            connection
          }
        : {
            id: updatedOrg.id,
            name: updatedOrg.name,
            description: updatedOrg.description,
            ehr_vendor_id: updatedOrg.ehr_vendor_id,
            connection_id: updatedOrg.connection_id,
            administrators: updatedOrg.administrators,
            notes: updatedOrg.notes,
            status: updatedOrg.status,
            // Provide default timestamps for legacy documents that may not have them
            created_at: updatedOrg.created_at ?? new Date(0).toISOString(),
            updated_at: updatedOrg.updated_at ?? new Date().toISOString(),
            connection
          }

    return response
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
    const validatedData = (await validateOrganizationUpdate(
      this.environment,
      orgId,
      organizationData as Partial<OrganizationDomain.OrganizationUpdateRequestWithMultipleConnections>
    )) as Partial<OrganizationDomain.OrganizationUpdateRequestWithMultipleConnections>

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

    let connectionIds: string[] = orgDetails.properties.connection_ids || []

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

        // Skip connections without password - cannot update/create without credentials
        if (!hasRequiredPassword(connectionData)) {
          this.logger.warn({
            message:
              'Skipping connection update/create - password required for EHR service',
            requestId,
            userId,
            metadata: {
              orgId,
              connectionType: connectionData.type,
              connectionIndex: i
            }
          })
          // Keep existing connection ID if available
          if (connectionIds[i]) {
            newConnectionIds.push(connectionIds[i])
          }
          continue
        }

        const existingConnectionId = connectionIds[i]

        if (existingConnectionId) {
          // Try to update existing connection
          const exists = await this.connectionExists(
            existingConnectionId,
            requestId,
            userId
          )

          if (exists) {
            // Update existing connection
            await this.environment.ehrConnectionService.updateConnection(
              existingConnectionId,
              connectionData,
              requestId,
              userId
            )

            newConnectionIds.push(existingConnectionId)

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

    // Merge existing data with validated updates (ContractsController pattern)
    // Use destructuring to exclude 'connections' field which isn't part of Organization schema
    const { connections: requestConnections, ...organizationUpdate } = {
      ...existingOrg,
      ...validatedData,
      id: orgId,
      updated_at: new Date().toISOString(),
      ...(validatedData.connections !== undefined && {
        // Keep legacy connection_id in sync with the first entry in connection_ids
        // so the cleanup_orphan_connections task (which only reads connection_id)
        // never treats any of these connections as unreferenced.
        connection_id: connectionIds[0],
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

    // Trigger a post-update connection test (primary connection) to refresh backend error state.
    // Non-blocking for update success: log warning on test failure and continue.
    const primaryConnectionId = connectionIds[0]
    if (primaryConnectionId) {
      try {
        await this.environment.ehrConnectionService.testConnectionbyId(
          primaryConnectionId,
          orgId,
          requestId,
          userId
        )
        this.logger.info({
          message: 'Post-update primary connection test completed',
          requestId,
          userId,
          metadata: {
            orgId,
            connectionId: primaryConnectionId
          }
        })
      } catch (error: any) {
        this.logger.warn({
          message: 'Post-update primary connection test failed',
          requestId,
          userId,
          metadata: {
            orgId,
            connectionId: primaryConnectionId,
            error: getExceptionMessage(error)
          }
        })
      }
    }

    // Return the updated organization with full connection details
    const updatedOrg = await this.getOrganizationDetails(
      orgId,
      requestId,
      userId
    )

    // Fetch all connections for response
    const connections = await Promise.all(
      connectionIds.map(async id => {
        const connection =
          await this.environment.ehrConnectionService.getConnectionById(
            id,
            requestId,
            userId
          )
        return connection
      })
    )

    // Build response with proper discriminated union handling
    const response: OrganizationDomain.OrganizationUpdateResponse =
      updatedOrg.status === 'error'
        ? {
            id: updatedOrg.id,
            name: updatedOrg.name,
            description: updatedOrg.description,
            ehr_vendor_id: updatedOrg.ehr_vendor_id,
            // Include connection_id for backwards compatibility (first connection)
            connection_id: connectionIds[0],
            connection_ids: connectionIds,
            administrators: updatedOrg.administrators,
            notes: updatedOrg.notes,
            status: 'error' as const,
            error_code:
              'error_code' in updatedOrg
                ? updatedOrg.error_code
                : ('backend_error' as const),
            created_at: updatedOrg.created_at ?? new Date(0).toISOString(),
            updated_at: updatedOrg.updated_at ?? new Date().toISOString(),
            connections
          }
        : {
            id: updatedOrg.id,
            name: updatedOrg.name,
            description: updatedOrg.description,
            ehr_vendor_id: updatedOrg.ehr_vendor_id,
            // Include connection_id for backwards compatibility (first connection)
            connection_id: connectionIds[0],
            connection_ids: connectionIds,
            administrators: updatedOrg.administrators,
            notes: updatedOrg.notes,
            status: updatedOrg.status,
            created_at: updatedOrg.created_at ?? new Date(0).toISOString(),
            updated_at: updatedOrg.updated_at ?? new Date().toISOString(),
            connections
          }

    return response
  }

  /**
   * @deprecated Use createOrganizationWithMultipleConnections instead.
   * This legacy endpoint accepts either single or multiple connection formats.
   * For new implementations, use the multi-connection endpoint for better separation of concerns.
   *
   * Creates a new organization with a single connection (legacy format).
   * Validates organization data, creates connection, and stores organization document.
   * Includes automatic rollback on failure.
   */
  async createOrganization(
    organizationData: OrganizationDomain.OrganizationCreateRequest,
    requestId?: string,
    userId?: string
  ): Promise<OrganizationDomain.OrganizationCreateResponse> {
    this.logger.info({
      message: 'Creating organization (legacy single connection)',
      requestId,
      userId,
      metadata: {
        organizationName: organizationData.name
      }
    })

    // Validate the organization data including duplicate name checking
    // Use permissive validation that accepts both formats for backwards compatibility
    const validatedData = await validateCreateOrganization(
      this.environment,
      organizationData
    )

    // Auto-route to multi-connection method if connections array is provided
    if ('connections' in validatedData) {
      return this.createOrganizationWithMultipleConnections(
        validatedData,
        requestId,
        userId
      )
    }

    // Validate EHR vendor exists
    const isValidEHRVendor = await this.validateEHRVendorExists(
      validatedData.ehr_vendor_id,
      requestId,
      userId
    )

    if (!isValidEHRVendor) {
      throw new ValidationError('Invalid EHR vendor ID provided')
    }

    let connectionId: string | undefined

    try {
      this.logger.info({
        message: 'Creating single connection',
        requestId,
        userId,
        metadata: {
          orgName: validatedData.name,
          connectionType: validatedData.connection.type
        }
      })

      const createResult =
        await this.environment.ehrConnectionService.createConnection(
          validatedData.connection,
          requestId,
          userId
        )
      connectionId = createResult.id

      // Store organization with connection_id string
      const organization: Omit<OrganizationDomain.Organization, 'id'> = {
        name: validatedData.name.toLowerCase(),
        description: validatedData.description || '',
        connection_id: connectionId,
        ehr_vendor_id: validatedData.ehr_vendor_id,
        administrators: validatedData.administrators || [],
        updated_at: new Date().toISOString(),
        created_at: new Date().toISOString(),
        status: 'healthy',
        notes: validatedData.notes ?? false
      }

      const result = await this.environment.dataService.createDocument(
        this.appConfigEntity.getEsIndex('organizations'),
        organization,
        requestId,
        userId
      )

      this.logger.info({
        message: 'Organization created with single connection',
        requestId,
        userId,
        metadata: {
          organizationId: result.doc_id,
          connectionId: connectionId,
          name: validatedData.name
        }
      })

      // Build organization with proper discriminated union handling for status
      const organizationWithId: OrganizationDomain.Organization =
        organization.status === 'error'
          ? {
              id: result.doc_id,
              name: organization.name,
              description: organization.description,
              connection_id: organization.connection_id,
              ehr_vendor_id: organization.ehr_vendor_id,
              administrators: organization.administrators,
              notes: organization.notes,
              status: 'error' as const,
              error_code: 'backend_error' as const,
              created_at: organization.created_at,
              updated_at: organization.updated_at
            }
          : {
              id: result.doc_id,
              name: organization.name,
              description: organization.description,
              connection_id: organization.connection_id,
              ehr_vendor_id: organization.ehr_vendor_id,
              administrators: organization.administrators,
              notes: organization.notes,
              status: organization.status,
              created_at: organization.created_at,
              updated_at: organization.updated_at
            }

      // Safely parse the created organization document using Zod schema
      const parseResult =
        OrganizationDomain.validators.OrganizationSchema.safeParse(
          organizationWithId
        )

      if (!parseResult.success) {
        this.logger.error({
          message: 'Invalid organization document structure after creation',
          requestId,
          userId,
          metadata: {
            organizationId: result.doc_id,
            validationErrors: parseResult.error.issues,
            rawData: organizationWithId
          }
        })
        throw new ValidationError(
          `Invalid organization document structure for created organization ${result.doc_id}`
        )
      }

      // Get the connection details to return full summary
      const connection =
        await this.environment.ehrConnectionService.getConnectionById(
          connectionId,
          requestId,
          userId
        )

      // Build response with proper discriminated union handling
      const response: OrganizationDomain.OrganizationCreateResponse =
        parseResult.data.status === 'error'
          ? {
              id: parseResult.data.id,
              name: parseResult.data.name,
              description: parseResult.data.description,
              ehr_vendor_id: parseResult.data.ehr_vendor_id,
              connection_id: parseResult.data.connection_id,
              administrators: parseResult.data.administrators,
              notes: parseResult.data.notes,
              status: 'error',
              error_code: parseResult.data.error_code,
              created_at:
                parseResult.data.created_at ?? new Date(0).toISOString(),
              updated_at:
                parseResult.data.updated_at ?? new Date().toISOString(),
              connection
            }
          : {
              id: parseResult.data.id,
              name: parseResult.data.name,
              description: parseResult.data.description,
              ehr_vendor_id: parseResult.data.ehr_vendor_id,
              connection_id: parseResult.data.connection_id,
              administrators: parseResult.data.administrators,
              notes: parseResult.data.notes,
              status: parseResult.data.status,
              created_at:
                parseResult.data.created_at ?? new Date(0).toISOString(),
              updated_at:
                parseResult.data.updated_at ?? new Date().toISOString(),
              connection
            }

      return response
    } catch (error) {
      this.logger.error({
        message: 'Failed to create organization',
        requestId,
        userId,
        metadata: {
          error: getExceptionMessage(error),
          organizationName: validatedData.name,
          connectionId
        }
      })

      // Rollback: Delete created connection
      if (connectionId) {
        try {
          await this.environment.ehrConnectionService.deleteConnection(
            connectionId,
            requestId,
            userId
          )
        } catch (rollbackError) {
          this.logger.error({
            message: 'Failed to rollback connection',
            requestId,
            userId,
            metadata: {
              connectionId,
              error: getExceptionMessage(rollbackError)
            }
          })
        }
      }

      throw error
    }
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

    // Validate EHR vendor exists
    const isValidEHRVendor = await this.validateEHRVendorExists(
      validatedData.ehr_vendor_id,
      requestId,
      userId
    )

    if (!isValidEHRVendor) {
      throw new ValidationError('Invalid EHR vendor ID provided')
    }

    if (validatedData.connections.length === 0) {
      throw new ValidationError('At least one connection is required')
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

      // Store organization with connection_ids array.
      // Also keep the legacy connection_id field (first connection) so that
      // existing tooling (e.g. the cleanup_orphan_connections task) that only
      // reads the scalar field continues to recognise all connections as referenced.
      const now = new Date().toISOString()
      const organization = {
        name: validatedData.name.toLowerCase(),
        description: validatedData.description || '',
        connection_id: connectionIds[0],
        connection_ids: connectionIds,
        ehr_vendor_id: validatedData.ehr_vendor_id,
        administrators: validatedData.administrators,
        updated_at: now,
        created_at: now,
        status: 'healthy' as const,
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

      // Fetch all connections for response
      const connections = await Promise.all(
        connectionIds.map(async id => {
          const connection =
            await this.environment.ehrConnectionService.getConnectionById(
              id,
              requestId,
              userId
            )
          return connection
        })
      )

      // Build response with proper discriminated union handling for multi-connection organization
      const response: OrganizationDomain.OrganizationCreateResponse = {
        id: result.doc_id,
        name: organization.name,
        description: organization.description,
        ehr_vendor_id: organization.ehr_vendor_id,
        // Include connection_id for backwards compatibility (first connection)
        connection_id: connectionIds[0],
        connection_ids: connectionIds,
        administrators: organization.administrators,
        notes: organization.notes,
        status: organization.status,
        created_at: organization.created_at,
        updated_at: organization.updated_at,
        connections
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
}
