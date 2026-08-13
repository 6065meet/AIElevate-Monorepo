import { ValidationError } from '@/library-common-resources/errors/exceptions'
import { ClaimDomain } from '@/library-common-resources/validators/domains/Claim'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'
import { validateOrgId } from '@/src/lib/routes-helper-functions'
import type { FeedbackRequest } from '../schemas/claims'

export class ClaimController extends BaseEnvironment {
  async getClaims(
    body: ClaimDomain.ClaimListRequest,
    requestId: string,
    userId: string | undefined
  ): Promise<ClaimDomain.ClaimListResponse> {
    try {
      const validatedBody =
        ClaimDomain.validators.ClaimListRequestSchema.parse(body)
      // Populate Org Ids (validate and possibly populate)
      const orgIds = validatedBody.organizationIds
      validatedBody.organizationIds = await validateOrgId(
        this.environment,
        orgIds
      )

      // If no organizations are accessible, return empty results without calling ES
      if (
        !validatedBody.organizationIds ||
        validatedBody.organizationIds.length === 0
      ) {
        return ClaimDomain.validators.ClaimListResponseSchema.parse({
          totals: { count: 0 },
          docs: []
        })
      }

      const results = await this.environment.claimManager.getClaims(
        validatedBody,
        requestId,
        userId
      )

      return results
    } catch (error) {
      this.logger.error({
        message: 'Error retrieving claims',
        requestId,
        userId,
        error: error instanceof Error ? error.message : String(error)
      })
      throw error
    }
  }

  async getClaim(
    claimId: string,
    requestId: string,
    userId: string | undefined
  ): Promise<ClaimDomain.ClaimGetResponse> {
    try {
      const results = await this.environment.claimManager.getClaim(
        claimId,
        requestId,
        userId
      )
      return results
    } catch (error) {
      this.logger.error({
        message: `Error retrieving claim: ${claimId}`,
        requestId,
        userId,
        error: error instanceof Error ? error.message : String(error)
      })
      throw error
    }
  }

  async getClaimLogs(
    claimId: string,
    requestId: string,
    userId: string | undefined
  ): Promise<ClaimDomain.ClaimLogEvent[]> {
    try {
      // Validate claimId parameter
      const claimIdPattern = /^[0-9]+$/ // Allow only digits (numeric)

      if (
        !claimId ||
        typeof claimId !== 'string' ||
        !claimIdPattern.test(claimId.trim())
      ) {
        throw new ValidationError(
          'Invalid claimId: must be a non-empty numeric string'
        )
      }

      const activities = await this.environment.claimManager.getClaimLogs(
        claimId.trim(),
        requestId,
        userId
      )

      return activities
    } catch (error) {
      this.logger.error({
        message: `Error retrieving claim logs: ${claimId}`,
        requestId,
        userId,
        error: error instanceof Error ? error.message : String(error)
      })
      throw error
    }
  }
  async getClaimEDIBuffer(
    claimId: string,
    requestId: string,
    userId: string | undefined
  ): Promise<{ filename: string; content: Buffer; mimeType: string }> {
    try {
      const results = await this.environment.claimManager.getClaimEDIBuffer(
        claimId,
        requestId,
        userId
      )
      return results
    } catch (error) {
      this.logger.error({
        message: `Error retrieving edi data for claim: ${claimId}`,
        requestId,
        userId,
        error: error instanceof Error ? error.message : String(error)
      })
      throw error
    }
  }

  async logFeedback(
    body: FeedbackRequest,
    userId: string,
    requestId: string
  ): Promise<void> {
    try {
      await this.environment.claimManager.logFeedback(body, userId, requestId)
    } catch (error) {
      this.logger.error({
        message: 'Error logging customer feedback',
        requestId,
        userId,
        error: error instanceof Error ? error.message : String(error)
      })
      throw error
    }
  }

  async getFilterOptions(
    request: ClaimDomain.ClaimFilterOptionsRequest,
    organizationIds: string[] | undefined,
    requestId: string,
    userId: string | undefined
  ): Promise<ClaimDomain.ClaimFilterOptionsResponse> {
    try {
      // Validate and possibly populate organization IDs if provided
      let validatedOrgIds: string[] | undefined
      if (organizationIds && organizationIds.length > 0) {
        validatedOrgIds = await validateOrgId(this.environment, organizationIds)
      }

      const options = await this.environment.claimManager.getFilterOptions(
        request,
        validatedOrgIds,
        requestId,
        userId
      )

      return { field: request.field, options }
    } catch (error) {
      this.logger.error({
        message: 'Error getting filter options',
        requestId,
        userId,
        error: error instanceof Error ? error.message : String(error)
      })
      throw error
    }
  }
}
