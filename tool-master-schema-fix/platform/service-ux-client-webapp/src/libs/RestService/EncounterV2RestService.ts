import {
  ClaimsV2Domain,
  ClaimsV2FieldMapping
} from '@/library-common-resources/validators/domains/ClaimsV2'
import type { ListParamsQueryConfigWithoutFieldMapping } from '@/library-common-resources/validators/domains/Common/entities/listParams'
import {
  EncounterDomain,
  EncounterFieldMapping
} from '@/library-common-resources/validators/domains/Encounter'
import { buildListParamsQuery } from '@/src/libs/listParams/buildListParamsQuery'
import { buildOrganizationScopeQuery } from '@/src/libs/listParams/buildOrganizationScopeQuery'
import { Endpoint } from '@/src/types/endpoints'
import RestServiceBase from './RestServiceBase'

export type EncounterV2ListParamsQueryConfig<
  TFilterKey extends string = string,
  TSortableField extends string = string
> = ListParamsQueryConfigWithoutFieldMapping<TFilterKey, TSortableField>

export type EncounterV2ClaimsListParamsQueryConfig<
  TFilterKey extends string = string,
  TSortableField extends string = string
> = ListParamsQueryConfigWithoutFieldMapping<TFilterKey, TSortableField>

/**
 * REST service for Claim Flow v2 encounter API operations.
 */
export default class EncounterV2RestService extends RestServiceBase {
  /**
   * Retrieves Claim Flow v2 encounters using ListParams configuration.
   */
  async getEncounters<
    TFilterKey extends string = string,
    TSortableField extends string = string
  >(
    queryConfig: EncounterV2ListParamsQueryConfig<TFilterKey, TSortableField>
  ): Promise<EncounterDomain.EncounterGetListResponse> {
    const queryParams = buildListParamsQuery({
      ...queryConfig,
      fieldMapping: EncounterFieldMapping
    })

    return this.get({
      endpoint: Endpoint.GET_ENCOUNTERS_V2,
      request: {},
      requestSchema: undefined,
      responseSchema: EncounterDomain.validators.EncounterGetListResponseSchema,
      queryParams
    })
  }

  /**
   * Retrieves detailed information for a specific encounter by ID.
   */
  async getEncounter(
    request: EncounterDomain.EncounterGetRequest,
    organizationIds?: string[],
    orgId?: string
  ): Promise<EncounterDomain.EncounterGetResponse> {
    return this.get({
      endpoint: Endpoint.GET_ENCOUNTER_V2_BY_ID,
      request,
      requestSchema: EncounterDomain.validators.EncounterGetRequestSchema,
      responseSchema: EncounterDomain.validators.EncounterGetResponseSchema,
      tokens: { encounterId: request.encounterId },
      queryParams: buildOrganizationScopeQuery(organizationIds, orgId)
    })
  }

  /**
   * Retrieves Claim Flow v2 claims scoped to a specific encounter using ListParams configuration.
   */
  async getEncounterClaims<
    TFilterKey extends string = string,
    TSortableField extends string = string
  >(
    request: EncounterDomain.EncounterGetRequest,
    queryConfig: EncounterV2ClaimsListParamsQueryConfig<
      TFilterKey,
      TSortableField
    >
  ): Promise<ClaimsV2Domain.ClaimsV2GetListResponse> {
    const queryParams = buildListParamsQuery({
      ...queryConfig,
      fieldMapping: ClaimsV2FieldMapping
    })

    return this.get({
      endpoint: Endpoint.GET_ENCOUNTER_V2_CLAIMS,
      request,
      requestSchema: EncounterDomain.validators.EncounterGetRequestSchema,
      responseSchema: ClaimsV2Domain.validators.ClaimsV2GetListResponseSchema,
      queryParams,
      tokens: { encounterId: request.encounterId }
    })
  }
}
