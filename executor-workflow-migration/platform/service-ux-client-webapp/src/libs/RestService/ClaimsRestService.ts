import { z } from 'zod'
import { ClaimDomain } from '@/library-common-resources/validators/domains/Claim'
import { Endpoint } from '@/src/types/endpoints'
import RestServiceBase from './RestServiceBase'

/**
 * REST service for claims-related API operations
 * Provides methods for retrieving, managing, and interacting with claim data
 */
export default class ClaimsRestService extends RestServiceBase {
  /**
   * Retrieves a list of claims based on the provided request criteria
   */
  async getClaims(
    request: ClaimDomain.ClaimListRequest
  ): Promise<ClaimDomain.ClaimListResponse> {
    return this.post({
      endpoint: Endpoint.GET_CLAIMS,
      request,
      requestSchema: ClaimDomain.validators.ClaimListRequestSchema,
      responseSchema: ClaimDomain.validators.ClaimListResponseSchema
    })
  }

  /**
   * Retrieves detailed information for a specific claim by ID
   */
  async getClaim(
    request: ClaimDomain.ClaimGetRequest
  ): Promise<ClaimDomain.ClaimGetResponse> {
    return this.get({
      endpoint: Endpoint.GET_CLAIM_BY_ID,
      request,
      requestSchema: ClaimDomain.validators.ClaimGetRequestSchema,
      responseSchema: ClaimDomain.validators.ClaimGetResponseSchema,
      tokens: { id: request.id }
    })
  }

  /**
   * Retrieves log entries for a specific claim
   */
  async getClaimLogs(
    request: ClaimDomain.ClaimLogsGetRequest
  ): Promise<ClaimDomain.ClaimLogsGetResponse> {
    return this.get({
      endpoint: Endpoint.GET_CLAIM_LOGS,
      request,
      requestSchema: ClaimDomain.validators.ClaimLogsGetRequestSchema,
      responseSchema: ClaimDomain.validators.ClaimLogsGetResponseSchema,
      tokens: { id: request.id }
    })
  }

  /**
   * Downloads the EDI file for a specific claim
   */
  async getClaimEdiFile(
    request: ClaimDomain.ClaimEdiFileGetRequest
  ): Promise<ClaimDomain.ClaimEdiFileGetResponse> {
    return this.get({
      endpoint: Endpoint.DOWNLOAD_CLAIM_EDI,
      request,
      requestSchema: ClaimDomain.validators.ClaimEdiFileGetRequestSchema,
      responseSchema: ClaimDomain.validators.ClaimEdiFileGetResponseSchema,
      tokens: { claimId: request.claimId }
    })
  }

  /**
   * Saves feedback for a claim
   */
  async saveFeedback(
    request: ClaimDomain.ClaimFeedbackCreateRequest
  ): Promise<void> {
    return this.post({
      endpoint: Endpoint.POST_CLAIM_FEEDBACK,
      request,
      requestSchema: ClaimDomain.validators.ClaimFeedbackCreateRequestSchema,
      responseSchema: z.any()
    })
  }

  /**
   * Retrieves filter options for claim fields
   */
  async getFilterOptions(
    request: ClaimDomain.ClaimFilterOptionsRequest
  ): Promise<ClaimDomain.ClaimFilterOptionsResponse> {
    return this.post({
      endpoint: Endpoint.GET_CLAIM_FILTER_OPTIONS,
      request,
      requestSchema: ClaimDomain.validators.ClaimFilterOptionsRequestSchema,
      responseSchema: ClaimDomain.validators.ClaimFilterOptionsResponseSchema
    })
  }
}
