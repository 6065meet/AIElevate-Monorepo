import type { ListParamsQueryConfigWithoutFieldMapping } from '@/library-common-resources/validators/domains/Common/entities/listParams'
import {
  ServiceDomain,
  ServiceFieldMapping
} from '@/library-common-resources/validators/domains/Service'
import { buildListParamsQuery } from '@/src/libs/listParams/buildListParamsQuery'
import { buildOrganizationScopeQuery } from '@/src/libs/listParams/buildOrganizationScopeQuery'
import { Endpoint } from '@/src/types/endpoints'
import RestServiceBase from './RestServiceBase'

export type ServiceV2ListParamsQueryConfig<
  TFilterKey extends string = string,
  TSortableField extends string = string
> = ListParamsQueryConfigWithoutFieldMapping<TFilterKey, TSortableField>

/**
 * REST service for Claim Flow v2 service API operations.
 */
export default class ServiceV2RestService extends RestServiceBase {
  /**
   * Retrieves Claim Flow v2 services using ListParams configuration.
   */
  async getServices<
    TFilterKey extends string = string,
    TSortableField extends string = string
  >(
    queryConfig: ServiceV2ListParamsQueryConfig<TFilterKey, TSortableField>
  ): Promise<ServiceDomain.ServiceGetListResponse> {
    const queryParams = buildListParamsQuery({
      ...queryConfig,
      fieldMapping: ServiceFieldMapping
    })

    return this.get({
      endpoint: Endpoint.GET_SERVICES_V2,
      request: {},
      requestSchema: undefined,
      responseSchema: ServiceDomain.validators.ServiceGetListResponseSchema,
      queryParams
    })
  }

  /**
   * Retrieves a single Claim Flow v2 service by id. Returns either the matched
   * service or, when the business id spans multiple organizations and no orgId
   * is given, the candidate set to disambiguate (see ServiceGetResponse union).
   */
  async getService(
    request: ServiceDomain.ServiceGetRequest,
    organizationIds?: string[],
    orgId?: string,
    claimId?: string
  ): Promise<ServiceDomain.ServiceGetResponse> {
    return this.get({
      endpoint: Endpoint.GET_SERVICE_V2_BY_ID,
      request,
      requestSchema: ServiceDomain.validators.ServiceGetRequestSchema,
      responseSchema: ServiceDomain.validators.ServiceGetResponseSchema,
      tokens: { serviceId: request.serviceId },
      queryParams: buildOrganizationScopeQuery(organizationIds, orgId, claimId)
    })
  }
}
