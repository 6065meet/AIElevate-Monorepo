import { ValidationError } from '@/library-common-resources/errors/exceptions'
import type { EHRVendorDomain } from '@/library-common-resources/validators/domains/EHRVendor'
import { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'
import {
  validateCreateOrganization,
  validateOrganizationUpdate
} from '../lib/routes-helper-functions'

export class OrganizationsController extends BaseEnvironment {
  async getOrganizationDetails(
    orgId: string,
    requestId: string,
    userId?: string
  ): Promise<OrganizationDomain.OrganizationGetResponse> {
    try {
      const orgDetails =
        await this.environment.organizationsManager.getOrganizationDetails(
          orgId,
          requestId,
          userId
        )
      return orgDetails
    } catch (error) {
      this.logger.error({
        message: 'Error getting organization details',
        requestId,
        userId,
        error: error instanceof Error ? error.message : String(error)
      })
      throw error
    }
  }

  async getAllOrganizations(
    requestId: string,
    userId?: string
  ): Promise<OrganizationDomain.OrganizationSummaryGetResponse[]> {
    try {
      const organizations =
        await this.environment.organizationsManager.getAllOrganizations(
          requestId,
          userId
        )
      return organizations
    } catch (error) {
      this.logger.error({
        message: 'Error getting all organizations',
        requestId,
        userId,
        error: error instanceof Error ? error.message : String(error)
      })
      throw error
    }
  }

  async getEHRVendors(
    requestId: string,
    userId?: string
  ): Promise<EHRVendorDomain.EHRVendorsListGetResponse> {
    try {
      const ehrVendors =
        await this.environment.organizationsManager.getEHRVendors(
          requestId,
          userId
        )
      return ehrVendors
    } catch (error) {
      this.logger.error({
        message: 'Error getting EHR vendors',
        requestId,
        userId,
        error: error instanceof Error ? error.message : String(error)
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
      const results =
        await this.environment.organizationsManager.deleteOrganization(
          orgId,
          requestId,
          userId
        )

      return results
    } catch (error) {
      this.logger.error({
        message: 'Error deleting organization',
        requestId,
        userId,
        error: error instanceof Error ? error.message : String(error)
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
    // Validate the edit organization data
    const validatedData = await validateOrganizationUpdate(
      this.environment,
      orgId,
      organizationData
    )

    const result =
      await this.environment.organizationsManager.updateOrganization(
        orgId,
        validatedData,
        requestId,
        userId
      )

    return result
  }

  async createOrganization(
    organizationData: OrganizationDomain.OrganizationCreateRequest,
    requestId: string,
    userId?: string
  ): Promise<OrganizationDomain.OrganizationCreateResponse> {
    try {
      // Validate the organization data including duplicate name checking
      const validatedData = await validateCreateOrganization(
        this.environment,
        organizationData
      )

      const result =
        await this.environment.organizationsManager.createOrganization(
          validatedData,
          requestId,
          userId
        )
      return result
    } catch (error) {
      this.logger.error({
        message: 'Error creating organization',
        requestId,
        userId,
        error: error instanceof Error ? error.message : String(error)
      })
      throw error
    }
  }

  async checkOrganizationsStatus(
    requestId: string,
    userId?: string
  ): Promise<OrganizationDomain.OrganizationStatusCheckResponse> {
    try {
      const result =
        await this.environment.organizationsManager.checkOrganizationsStatus(
          requestId,
          userId
        )
      return result
    } catch (error) {
      this.logger.error({
        message: 'Error checking organizations status',
        requestId,
        userId,
        error: error instanceof Error ? error.message : String(error)
      })
      throw error
    }
  }

  async claimNotes(
    organizationId: string,
    body: OrganizationDomain.OrganizationEhrNotesGetRequest,
    requestId?: string,
    userId?: string
  ): Promise<OrganizationDomain.OrganizationEhrNotesGetResponse> {
    try {
      const results =
        OrganizationDomain.validators.OrganizationEhrNotesGetRequestSchema.safeParse(
          body
        )

      if (!results.success) {
        throw new ValidationError('Invalid request body')
      }

      return await this.environment.organizationsManager.claimNotes(
        organizationId,
        results.data.enabled,
        requestId,
        userId
      )
    } catch (error) {
      this.logger.error({
        message: 'Error while toggling notes for organization',
        requestId,
        userId,
        metadata: {
          organizationId,
          notesEnabled: body.enabled,
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      })

      throw error
    }
  }
}
