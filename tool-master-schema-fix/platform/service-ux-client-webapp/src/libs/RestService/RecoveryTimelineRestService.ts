import { RecoveryTimelineDomain } from '@/library-common-resources/validators/domains/RecoveryTimeline'
import { buildOrganizationScopeQuery } from '@/src/libs/listParams/buildOrganizationScopeQuery'
import { Endpoint } from '@/src/types/endpoints'
import RestServiceBase from './RestServiceBase'

/**
 * REST service for recovery timeline API operations.
 */
export default class RecoveryTimelineRestService extends RestServiceBase {
  /**
   * Retrieves the recovery timeline for a specific encounter.
   */
  async getEncounterTimeline(
    encounterId: string,
    organizationIds?: string[],
    orgId?: string
  ): Promise<RecoveryTimelineDomain.RecoveryTimelineResponse> {
    return this.get({
      endpoint: Endpoint.GET_ENCOUNTER_V2_TIMELINE,
      request: {},
      requestSchema: undefined,
      responseSchema:
        RecoveryTimelineDomain.validators.RecoveryTimelineResponseSchema,
      tokens: { encounterId },
      queryParams: buildOrganizationScopeQuery(organizationIds, orgId)
    })
  }

  /**
   * Retrieves the recovery timeline for a specific service.
   */
  async getServiceTimeline(
    serviceId: string,
    organizationIds?: string[],
    orgId?: string
  ): Promise<RecoveryTimelineDomain.RecoveryTimelineResponse> {
    return this.get({
      endpoint: Endpoint.GET_SERVICE_V2_TIMELINE,
      request: {},
      requestSchema: undefined,
      responseSchema:
        RecoveryTimelineDomain.validators.RecoveryTimelineResponseSchema,
      tokens: { serviceId },
      queryParams: buildOrganizationScopeQuery(organizationIds, orgId)
    })
  }
}
