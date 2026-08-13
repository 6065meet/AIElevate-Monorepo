import {
  ClaimsV2Domain,
  ClaimsV2FieldMapping
} from '@/library-common-resources/validators/domains/ClaimsV2'
import type { ListParamsQueryConfigWithoutFieldMapping } from '@/library-common-resources/validators/domains/Common/entities/listParams'
import {
  ServiceDomain,
  ServiceFieldMapping
} from '@/library-common-resources/validators/domains/Service'
import { buildListParamsQuery } from '@/src/libs/listParams/buildListParamsQuery'
import { buildOrganizationScopeQuery } from '@/src/libs/listParams/buildOrganizationScopeQuery'
import { Endpoint, getApiUrl } from '@/src/types/endpoints'
import RestServiceBase from './RestServiceBase'

export type ClaimsV2ListParamsQueryConfig<
  TFilterKey extends string = string,
  TSortableField extends string = string
> = ListParamsQueryConfigWithoutFieldMapping<TFilterKey, TSortableField>

/**
 * REST service for Claim Flow v2 API operations.
 */
export default class ClaimsV2RestService extends RestServiceBase {
  /**
   * Retrieves Claim Flow v2 claims using ListParams configuration.
   * The query string is built internally via buildListParamsQuery with
   * ClaimsV2FieldMapping to avoid mapping mismatches at call sites.
   */
  async getClaims<
    TFilterKey extends string = string,
    TSortableField extends string = string
  >(
    queryConfig: ClaimsV2ListParamsQueryConfig<TFilterKey, TSortableField>
  ): Promise<ClaimsV2Domain.ClaimsV2GetListResponse> {
    const queryParams = buildListParamsQuery({
      ...queryConfig,
      fieldMapping: ClaimsV2FieldMapping
    })

    return this.get({
      endpoint: Endpoint.GET_CLAIMS_V2,
      request: {},
      requestSchema: undefined,
      responseSchema: ClaimsV2Domain.validators.ClaimsV2GetListResponseSchema,
      queryParams
    })
  }

  /**
   * Retrieves detailed information for a specific Claim Flow v2 claim by ID.
   */
  async getClaim(
    request: ClaimsV2Domain.ClaimsV2GetRequest,
    organizationIds?: string[]
  ): Promise<ClaimsV2Domain.ClaimsV2GetResponse> {
    return this.get({
      endpoint: Endpoint.GET_CLAIM_V2_BY_ID,
      request,
      requestSchema: ClaimsV2Domain.validators.ClaimsV2GetRequestSchema,
      responseSchema: ClaimsV2Domain.validators.ClaimsV2GetResponseSchema,
      tokens: { id: request.id },
      queryParams: buildOrganizationScopeQuery(organizationIds)
    })
  }

  /**
   * Retrieves the service rows belonging to a specific Claim Flow v2 claim
   * using ListParams configuration. The claim is addressed by the same unique
   * document id `getClaim` uses, and organization scoping is enforced
   * server-side — no client-side business-id resolution or org pinning needed.
   * Returns the same list shape as the services grid endpoint.
   */
  async getClaimServices<
    TFilterKey extends string = string,
    TSortableField extends string = string
  >(
    request: ClaimsV2Domain.ClaimsV2GetRequest,
    queryConfig: ListParamsQueryConfigWithoutFieldMapping<
      TFilterKey,
      TSortableField
    >
  ): Promise<ServiceDomain.ServiceGetListResponse> {
    const queryParams = buildListParamsQuery({
      ...queryConfig,
      fieldMapping: ServiceFieldMapping
    })

    return this.get({
      endpoint: Endpoint.GET_CLAIM_V2_SERVICES,
      request,
      requestSchema: ClaimsV2Domain.validators.ClaimsV2GetRequestSchema,
      responseSchema: ServiceDomain.validators.ServiceGetListResponseSchema,
      queryParams,
      tokens: { id: request.id }
    })
  }

  /**
   * Retrieves mocked file metadata for a Claim Flow v2 claim.
   */
  async getClaimFiles(
    request: ClaimsV2Domain.ClaimsV2ClaimFilesGetRequest,
    organizationIds?: string[]
  ): Promise<ClaimsV2Domain.ClaimsV2ClaimFilesGetResponse> {
    return this.get({
      endpoint: Endpoint.GET_CLAIM_V2_FILES,
      request,
      requestSchema:
        ClaimsV2Domain.validators.ClaimsV2ClaimFilesGetRequestSchema,
      responseSchema:
        ClaimsV2Domain.validators.ClaimsV2ClaimFilesGetResponseSchema,
      tokens: { id: request.id },
      queryParams: buildOrganizationScopeQuery(organizationIds)
    })
  }

  /**
   * Downloads a mocked claim file attachment for the Files tab.
   */
  async downloadClaimFile(
    request: ClaimsV2Domain.ClaimsV2ClaimFileDownloadRequest,
    fallbackFilename = 'claim-file',
    organizationIds?: string[]
  ): Promise<{ blob: Blob; filename: string }> {
    const parsedRequest = this._parseEndpointInput(
      Endpoint.DOWNLOAD_CLAIM_V2_FILE,
      'request',
      ClaimsV2Domain.validators.ClaimsV2ClaimFileDownloadRequestSchema,
      request
    )

    const baseUrl = getApiUrl(Endpoint.DOWNLOAD_CLAIM_V2_FILE, {
      id: parsedRequest.id,
      fileId: parsedRequest.fileId
    })

    const scopeQuery = buildOrganizationScopeQuery(organizationIds)
    const url = scopeQuery ? `${baseUrl}?${scopeQuery.toString()}` : baseUrl

    const response = await this._getHttpClient().get<Blob>(url, {
      responseType: 'blob',
      withCredentials: true
    })

    const filename =
      this._extractFilenameFromContentDisposition(
        response.headers['content-disposition']
      ) || fallbackFilename

    return {
      blob: response.data,
      filename
    }
  }
}
