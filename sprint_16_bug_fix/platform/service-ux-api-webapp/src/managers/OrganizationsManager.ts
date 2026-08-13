import {
  NotFoundError,
  ValidationError
} from '@/library-common-resources/errors/exceptions'
import { Schemas } from '@/library-common-resources/schemas'
import { EHRVendorDomain } from '@/library-common-resources/validators/domains/EHRVendor'
import { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'

export class OrganizationsManager extends BaseEnvironment {
  async getOrganizationDetails(
    orgId: string,
    requestId?: string,
    userId?: string
  ): Promise<OrganizationDomain.OrganizationGetResponse> {
    try {
      const orgDetails = await this.environment.dataService.getDocument(
        this.appConfig.indices.organization,
        orgId,
        requestId,
        userId
      )

      // Add the ID to the organization properties and safely parse
      const organizationData = {
        id: orgId,
        ...orgDetails.properties
      }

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
        throw new Error(
          `Invalid organization document structure for ID ${orgId}`
        )
      }

      return parseResult.data
    } catch (error: any) {
      this.logger.error({
        message: 'Error while getting organization details',
        requestId: requestId,
        userId: userId,
        metadata: {
          orgId,
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      })
      throw error
    }
  }

  async getAllOrganizations(
    requestId: string,
    userId?: string
  ): Promise<OrganizationDomain.OrganizationSummaryGetResponse[]> {
    try {
      const organizations = await this.environment.dataService.getDocuments(
        this.appConfig.indices.organization,
        100,
        requestId,
        userId
      )

      // Safely parse and validate organization documents
      const organizationDocs: OrganizationDomain.OrganizationGetResponse[] = []
      for (const doc of organizations?.docs || []) {
        const organizationData = {
          id: doc.id || doc._id, // Use id or fallback to _id from the document
          ...doc
        }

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

      // Get all connections in a single batch call
      let connectionsMap: Map<
        string,
        { frequency: string; time: string; lastProcessedAt: string | null }
      > = new Map()

      try {
        // Get all connections with their frequency, time, and lastProcessedAt data
        const allConnectionsResponse =
          await this.environment.ehrConnectionService.getConnections(
            requestId,
            userId
          )
        const allConnections = allConnectionsResponse.connections || []

        // Create a map of connectionId -> {frequency, time, lastProcessedAt} for fast lookup
        connectionsMap = new Map(
          allConnections.map((conn: any) => [
            conn.id,
            {
              frequency: conn.frequency,
              time: conn.time,
              lastProcessedAt: conn.last_processed_at || null
            }
          ])
        )
      } catch (connectionError: any) {
        this.logger.warn({
          message: 'Could not fetch connections for organization enrichment',
          requestId,
          userId,
          metadata: {
            error:
              connectionError instanceof Error
                ? connectionError.message
                : 'Unknown error'
          }
        })
        // Continue without connection enrichment if bulk fetch fails
      }

      // Transform to OrganizationSummaryResponse format and validate each response
      const organizationSummaries: OrganizationDomain.OrganizationSummaryGetResponse[] =
        []
      for (const org of organizationDocs) {
        const connectionData =
          org.connection_id && connectionsMap.has(org.connection_id)
            ? connectionsMap.get(org.connection_id)
            : null

        const summaryData = {
          id: org.id,
          name: org.name,
          description: org.description,
          ehr_vendor_id: org.ehr_vendor_id,
          connection_id: org.connection_id,
          administrators: org.administrators || [],
          notes: org.notes || false,
          status: org.status || 'Unknown',
          last_processed_at: connectionData?.lastProcessedAt || null,
          frequency: connectionData?.frequency || 'daily',
          time: connectionData?.time || 'Unknown'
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
    } catch (error: any) {
      this.logger.error({
        message: 'Error while getting all organizations',
        requestId: requestId,
        userId: userId,
        metadata: {
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      })
      throw error
    }
  }

  async getEHRVendors(
    requestId?: string,
    userId?: string
  ): Promise<EHRVendorDomain.EHRVendor[]> {
    try {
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
    } catch (error: any) {
      this.logger.error({
        message: 'Error while getting EHR vendors',
        requestId: requestId,
        userId: userId,
        metadata: {
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      })
      throw error
    }
  }

  async deleteOrganization(
    orgId: string,
    requestId: string,
    userId?: string
  ): Promise<OrganizationDomain.OrganizationDeleteResponse> {
    try {
      const orgDetails = await this.environment.dataService.getDocument(
        this.appConfig.indices.organization,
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
              error:
                connectionError instanceof Error
                  ? connectionError.message
                  : 'Unknown error'
            }
          })
          // Continue with organization deletion even if connection deletion fails
        }
      }

      // Delete the organization document
      await this.environment.dataService.deleteDocument(
        this.appConfig.indices.organization,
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
    } catch (error: any) {
      this.logger.error({
        message: 'Error while deleting organization',
        requestId: requestId,
        userId: userId,
        metadata: {
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      })
      throw error
    }
  }

  async updateOrganization(
    orgId: string,
    organizationData: OrganizationDomain.OrganizationUpdateRequest,
    requestId?: string,
    userId?: string
  ): Promise<OrganizationDomain.OrganizationUpdateResponse> {
    try {
      if (organizationData.ehr_vendor_id) {
        const isValidEHRVendor = await this.validateEHRVendorExists(
          organizationData.ehr_vendor_id,
          requestId,
          userId
        )

        if (!isValidEHRVendor) {
          throw new ValidationError('Invalid EHR vendor ID provided')
        }
      }

      // Prepare organization data for update
      const organizationUpdate: Partial<OrganizationDomain.OrganizationGetResponse> =
        {
          name: organizationData.name,
          description: organizationData.description,
          connection_id: organizationData.connection_id,
          ehr_vendor_id: organizationData.ehr_vendor_id,
          administrators: organizationData.administrators,
          updated_at: new Date().toISOString()
        }

      // Update the organization document
      await this.environment.dataService.create_update_Document(
        this.appConfig.indices.organization,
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
          name: organizationData.name
        }
      })

      return await this.getOrganizationDetails(orgId, requestId, userId)
    } catch (error: any) {
      this.logger.error({
        message: 'Error while updating organization',
        requestId,
        userId,
        metadata: {
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      })
      throw error
    }
  }

  async validateEHRVendorExists(
    ehrVendorId: string,
    requestId?: string,
    userId?: string
  ): Promise<boolean> {
    try {
      const ehrVendors = await this.getEHRVendors(requestId, userId)
      return ehrVendors.some(vendor => vendor.id === ehrVendorId)
    } catch (error: any) {
      this.logger.error({
        message: 'Error while validating EHR vendor',
        requestId,
        userId,
        metadata: {
          ehrVendorId,
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      })
      return false
    }
  }

  async createConnection(
    organizationData: OrganizationDomain.OrganizationCreateRequest,
    requestId: string,
    userId?: string
  ): Promise<string> {
    try {
      const createResult =
        await this.environment.ehrConnectionService.createConnection(
          organizationData.connection,
          requestId,
          userId
        )
      return createResult.id
    } catch (error: any) {
      this.logger.error({
        message: 'Error while finding or creating connection',
        requestId,
        userId,
        metadata: {
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      })
      throw error
    }
  }

  async createOrganization(
    organizationData: OrganizationDomain.OrganizationCreateRequest,
    requestId: string,
    userId?: string
  ): Promise<OrganizationDomain.Organization> {
    try {
      const isValidEHRVendor = await this.validateEHRVendorExists(
        organizationData.ehr_vendor_id,
        requestId,
        userId
      )

      if (!isValidEHRVendor) {
        throw new ValidationError('Invalid EHR vendor ID provided')
      }

      const connectionId = await this.createConnection(
        organizationData,
        requestId,
        userId
      )

      const organization: Omit<OrganizationDomain.Organization, 'id'> = {
        name: organizationData.name.toLowerCase(), // Store name in lowercase for uniqueness check due to keyword fields
        description: organizationData.description || '',
        connection_id: connectionId,
        ehr_vendor_id: organizationData.ehr_vendor_id,
        administrators: organizationData.administrators,
        updated_at: new Date().toISOString(),
        created_at: new Date().toISOString(),
        status: 'healthy',
        notes: organizationData.notes ?? false
      }

      const result = await this.environment.dataService.createDocument(
        this.appConfig.indices.organization,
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
          name: organizationData.name
        }
      })

      const organizationWithId: OrganizationDomain.Organization = {
        id: result.doc_id,
        ...organization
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
        throw new Error(
          `Invalid organization document structure for created organization ${result.doc_id}`
        )
      }

      return parseResult.data
    } catch (error: any) {
      this.logger.error({
        message: 'Error while creating organization',
        requestId,
        userId,
        metadata: {
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      })
      throw error
    }
  }

  async checkOrganizationsStatus(
    requestId: string,
    userId?: string
  ): Promise<OrganizationDomain.OrganizationStatusCheckResponse> {
    try {
      this.logger.info({
        message: 'Checking organizations status for errors',
        requestId,
        userId
      })

      // Get all organizations
      const organizations = await this.environment.dataService.getDocuments(
        this.appConfig.indices.organization,
        1000, // Increase limit to check all organizations
        requestId,
        userId
      )

      const docs = organizations?.docs || []
      const totalOrganizations = docs.length

      // Count organizations with status "error" (case-insensitive)
      const errorCount = docs.filter((org: any) => {
        const status = org.status
        return (
          status &&
          typeof status === 'string' &&
          status.toLowerCase() === 'error'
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
    } catch (error: any) {
      this.logger.error({
        message: 'Error while checking organizations status',
        requestId,
        userId,
        metadata: {
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      })
      throw error
    }
  }

  async claimNotes(
    organizationId: string,
    enabled: boolean,
    requestId?: string,
    userId?: string
  ): Promise<OrganizationDomain.OrganizationEhrNotesGetResponse> {
    try {
      // Checks if org exist, if not an error (404) is thrown
      await this.environment.dataService.getDocument(
        'organizations',
        organizationId,
        requestId,
        userId
      )

      // Update the notes boolean
      await this.environment.dataService.create_update_Document(
        'organizations',
        organizationId,
        { notes: enabled },
        requestId,
        userId
      )

      this.logger.info({
        message: `Successfully set notes to ${enabled} for organization ${organizationId}`,
        requestId,
        userId,
        metadata: { organizationId }
      })

      const response =
        OrganizationDomain.validators.OrganizationEhrNotesGetResponseSchema.parse(
          {
            organizationId,
            notesEnabled: enabled
          }
        )

      return response
    } catch (error: any) {
      this.logger.error({
        message: 'Error while toggling notes for organization',
        requestId,
        userId,
        metadata: {
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      })
      if (error.status === 404) {
        throw new NotFoundError(
          `Organization with ID ${organizationId} does not exist.`
        )
      }
      throw error
    }
  }
}
