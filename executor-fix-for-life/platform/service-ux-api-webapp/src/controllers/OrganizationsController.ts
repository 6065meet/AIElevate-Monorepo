import {
  getExceptionMessage,
  ValidationError
} from '@/library-common-resources/errors/exceptions'
import { Schemas } from '@/library-common-resources/schemas'
import type { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'
import { EHRVendorDomain } from '@/library-common-resources/validators/domains/EHRVendor'
import { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'
import {
  validateCreateOrganization,
  validateOrganizationUpdate
} from '../lib/routes-helper-functions'

export class OrganizationsController extends BaseEnvironment {
  async getOrganizationList(): Promise<OrganizationDomain.OrganizationList> {
    const result = await this.environment.dataService.getDocuments(
      this.appConfigEntity.getEsIndex('organizations'),
      // retrieve "all" organization by default - It fixes various bugs because of the default of 10 items...
      1000
    )
    return result
  }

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
    const rawOrgData: any = {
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
      const rawOrgData: any = {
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

    // Fetch connections individually for each organization by ID
    // This is safer than getConnections() which has a max size limit (10000)
    // and ensures we never miss a connection even if there are more than 10000
    const connectionsMap = new Map<
      string,
      ConnectionDomain.ConnectionGetResponse
    >()

    // Get unique connection IDs from all organizations
    const connectionIds = [
      ...new Set(
        organizationDocs
          .map(org => org.connection_id)
          .filter((id): id is string => !!id)
      )
    ]

    this.logger.info({
      message: 'Fetching connections for organizations by ID',
      requestId,
      userId,
      metadata: {
        totalOrganizations: organizationDocs.length,
        uniqueConnectionIds: connectionIds.length,
        ehrVendorsCount: ehrVendorsMap.size
      }
    })

    // Fetch all connections in parallel for better performance
    const connectionPromises = connectionIds.map(async connectionId => {
      try {
        const connection =
          await this.environment.ehrConnectionService.getConnectionById(
            connectionId,
            requestId,
            userId
          )
        return { connectionId, connection, error: null }
      } catch (error: any) {
        // Connection not found - will be marked as orphaned below
        return { connectionId, connection: null, error }
      }
    })

    const connectionResults = await Promise.all(connectionPromises)

    // Track failed connection fetches for logging
    const failedConnections = connectionResults.filter(r => !r.connection)

    if (failedConnections.length > 0) {
      this.logger.warn({
        message: 'Some connections could not be fetched',
        requestId,
        userId,
        metadata: {
          failedConnections: failedConnections.map(f => ({
            connectionId: f.connectionId,
            error: getExceptionMessage(f.error)
          })),
          failedCount: failedConnections.length,
          totalConnectionIds: connectionIds.length
        }
      })
    }

    // Build the connections map from successful fetches
    for (const result of connectionResults) {
      if (result.connection) {
        connectionsMap.set(result.connectionId, result.connection)
      }
    }

    // Transform to OrganizationSummaryResponse format and validate each response
    const organizationSummaries: OrganizationDomain.OrganizationSummaryGetResponse[] =
      []
    for (const org of organizationDocs) {
      const connection =
        org.connection_id && connectionsMap.has(org.connection_id)
          ? connectionsMap.get(org.connection_id)
          : undefined

      // Perform validation checks to determine status and error_code
      const hasOrphanedConnection = !connection && org.connection_id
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
              // Keep connection_id for debugging orphaned references
              connection_id: org.connection_id,
              administrators: org.administrators || [],
              notes: org.notes || false,
              status: 'error',
              error_code: error_code || 'backend_error',
              // Provide default timestamps for legacy documents that may not have them
              created_at: org.created_at ?? new Date(0).toISOString(),
              updated_at: org.updated_at ?? new Date().toISOString(),
              // Include full connection object if available (password already masked by connection service)
              connection
            }
          : {
              id: org.id,
              name: org.name,
              description: org.description,
              ehr_vendor_id: org.ehr_vendor_id,
              // Include EHR vendor name for frontend convenience (eliminates need for separate vendor lookup)
              ehr_vendor_name: ehrVendorsMap.get(org.ehr_vendor_id),
              // Keep connection_id for debugging orphaned references
              connection_id: org.connection_id,
              administrators: org.administrators || [],
              notes: org.notes || false,
              status,
              // Provide default timestamps for legacy documents that may not have them
              created_at: org.created_at ?? new Date(0).toISOString(),
              updated_at: org.updated_at ?? new Date().toISOString(),
              // Include full connection object if available (password already masked by connection service)
              connection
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

  async validateEHRVendorExists(
    ehrVendorId: string,
    requestId?: string,
    userId?: string
  ): Promise<boolean> {
    const ehrVendors = await this.getEHRVendors(requestId, userId)
    return ehrVendors.some(vendor => vendor.id === ehrVendorId)
  }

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

  async updateOrganization(
    orgId: string,
    organizationData: OrganizationDomain.OrganizationUpdateRequest,
    requestId?: string,
    userId?: string
  ): Promise<OrganizationDomain.OrganizationUpdateResponse> {
    // Validate the edit organization data
    const validatedData = await validateOrganizationUpdate(
      this.environment,
      orgId,
      organizationData
    )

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

    // Connection data is now always provided (required in schema)
    // Check if existing connection exists or is orphaned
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

  async createOrganization(
    organizationData: OrganizationDomain.OrganizationCreateRequest,
    requestId?: string,
    userId?: string
  ): Promise<OrganizationDomain.OrganizationCreateResponse> {
    // Validate the organization data including duplicate name checking
    const validatedData = await validateCreateOrganization(
      this.environment,
      organizationData
    )

    const isValidEHRVendor = await this.validateEHRVendorExists(
      validatedData.ehr_vendor_id,
      requestId,
      userId
    )

    if (!isValidEHRVendor) {
      throw new ValidationError('Invalid EHR vendor ID provided')
    }

    const connectionId = await this.createConnection(
      validatedData,
      requestId,
      userId
    )

    const organization: Omit<OrganizationDomain.Organization, 'id'> = {
      name: validatedData.name.toLowerCase(), // Store name in lowercase for uniqueness check due to keyword fields
      description: validatedData.description || '',
      connection_id: connectionId,
      ehr_vendor_id: validatedData.ehr_vendor_id,
      administrators: validatedData.administrators,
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
      message: 'Organization created successfully',
      requestId,
      userId,
      metadata: {
        organizationId: result.doc_id,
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
            // Provide default timestamps for legacy documents that may not have them
            created_at:
              parseResult.data.created_at ?? new Date(0).toISOString(),
            updated_at: parseResult.data.updated_at ?? new Date().toISOString(),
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
            // Provide default timestamps for legacy documents that may not have them
            created_at:
              parseResult.data.created_at ?? new Date(0).toISOString(),
            updated_at: parseResult.data.updated_at ?? new Date().toISOString(),
            connection
          }

    return response
  }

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
