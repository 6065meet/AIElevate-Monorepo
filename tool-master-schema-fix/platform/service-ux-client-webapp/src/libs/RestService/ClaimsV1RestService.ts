import { z } from 'zod'
import { ClaimDomain } from '@/library-common-resources/validators/domains/Claim'
import { Endpoint, getApiUrl } from '@/src/types/endpoints'
import RestServiceBase from './RestServiceBase'

/**
 * REST service for Claim Flow v1 API operations.
 */
export default class ClaimsV1RestService extends RestServiceBase {
  /**
   * Retrieves a list of claims based on the provided request criteria.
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
   * Retrieves detailed information for a specific claim by ID.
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
   * Retrieves log entries for a specific claim.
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
   * Downloads the EDI file for a specific claim.
   * Returns `null` when the server answers `204 No Content` — the claim exists
   * but has no EDI file to download. (Not routed through the generic `get`
   * helper because that validates the body against a non-empty-string schema,
   * which a 204 has no way to satisfy.)
   */
  async getClaimEdiFile(
    request: ClaimDomain.ClaimEdiFileGetRequest
  ): Promise<ClaimDomain.ClaimEdiFileGetResponse | null> {
    const parsedRequest = this._parseEndpointInput(
      Endpoint.DOWNLOAD_CLAIM_EDI,
      'request',
      ClaimDomain.validators.ClaimEdiFileGetRequestSchema,
      request
    )

    const url = getApiUrl(Endpoint.DOWNLOAD_CLAIM_EDI, {
      claimId: parsedRequest.id
    })

    const response = await this._getHttpClient().get<string>(url, {
      withCredentials: true
    })

    // 204 No Content: the claim has no EDI file to download.
    if (response.status === 204) {
      return null
    }

    const parsedResponse =
      ClaimDomain.validators.ClaimEdiFileGetResponseSchema.safeParse(
        response.data
      )

    if (!parsedResponse.success) {
      throw new Error(
        this._formatResponseValidationError(
          Endpoint.DOWNLOAD_CLAIM_EDI,
          ClaimDomain.validators.ClaimEdiFileGetResponseSchema,
          parsedResponse,
          request,
          response.data
        )
      )
    }

    return parsedResponse.data
  }

  /**
   * Downloads a zip archive containing EDI files for all claims in an encounter.
   * Returns `null` when the server answers `204 No Content` — the encounter has
   * no claims/EDI to download (an orphan encounter, or one the caller can't see).
   */
  async getBulkClaimEdiArchiveByEncounter(
    params: ClaimDomain.ClaimEdiBulkDownloadByEncounterParams,
    request: ClaimDomain.ClaimEdiBulkDownloadByEncounterRequest
  ): Promise<{ blob: Blob; filename: string } | null> {
    const parsedParams = this._parseEndpointInput(
      Endpoint.DOWNLOAD_CLAIM_EDI_BULK_BY_ENCOUNTER,
      'params',
      ClaimDomain.validators.ClaimEdiBulkDownloadByEncounterParamsSchema,
      params
    )
    const parsedRequest = this._parseEndpointInput(
      Endpoint.DOWNLOAD_CLAIM_EDI_BULK_BY_ENCOUNTER,
      'request',
      ClaimDomain.validators.ClaimEdiBulkDownloadByEncounterRequestSchema,
      request
    )

    const url = getApiUrl(Endpoint.DOWNLOAD_CLAIM_EDI_BULK_BY_ENCOUNTER, {
      encounterId: parsedParams.encounterId
    })

    const response = await this._getHttpClient().post<Blob>(
      url,
      parsedRequest,
      {
        responseType: 'blob',
        withCredentials: true
      }
    )

    // 204 No Content: nothing to download for this encounter.
    if (response.status === 204) {
      return null
    }

    const fallbackFilename = `encounter-${parsedParams.encounterId}-edi.zip`
    const filename =
      this._extractFilenameFromContentDisposition(
        response.headers['content-disposition']
      ) || fallbackFilename

    return {
      blob: response.data,
      filename
    }
  }

  /**
   * Saves feedback for a claim.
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
   * Retrieves filter options for claim fields.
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
