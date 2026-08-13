import type { RecoveryTimelineDomain } from '@/library-common-resources/validators/domains/RecoveryTimeline'
import type { ServiceDomain } from '@/library-common-resources/validators/domains/Service'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'

/**
 * Thin facade for the services endpoints. The list/detail query + mapping live
 * in ServiceV2Service; the recovery timeline is composed from
 * recoveryTimelineService. The controller just wires HTTP routes to those.
 */
export class ServiceController extends BaseEnvironment {
  /**
   * Returns services list using validated ListParams.
   */
  async getServicesWithListParams(
    listParams: ServiceDomain.ServiceGetListParams,
    userContext: UserDomain.UserContext
  ): Promise<ServiceDomain.ServiceGetListResponse> {
    return this.environment.serviceV2Service.searchServicesWithListParams(
      listParams,
      userContext
    )
  }

  /**
   * Returns a single service by id.
   */
  async getService(
    serviceId: string,
    _requestId?: string,
    _userId?: string,
    organizationIds?: unknown,
    orgId?: string,
    claimId?: string
  ): Promise<ServiceDomain.ServiceGetResponse> {
    return this.environment.serviceV2Service.getService(
      serviceId,
      _requestId,
      _userId,
      organizationIds,
      orgId,
      claimId
    )
  }

  /**
   * Returns the recovery timeline scoped to a single service line.
   * Claim markers span the full encounter for accurate x-axis positioning, but
   * their billed/denied/recovered amounts are scoped to this service line.
   */
  async getRecoveryTimelineByService(
    serviceId: string,
    userContext: UserDomain.UserContext,
    organizationIds?: unknown,
    orgId?: string
  ): Promise<RecoveryTimelineDomain.RecoveryTimelineResponse> {
    const service = await this.environment.recoveryTimelineService.getService(
      serviceId,
      userContext,
      organizationIds,
      orgId
    )

    const allServices =
      await this.environment.recoveryTimelineService.getServicesForEncounter(
        service.encounter_id,
        userContext,
        organizationIds,
        orgId
      )

    const claimEsIdMap =
      await this.environment.recoveryTimelineService.resolveClaimEsIdMap(
        allServices,
        userContext,
        organizationIds,
        orgId
      )

    return this.environment.recoveryTimelineService.buildTimeline(
      allServices,
      claimEsIdMap,
      serviceId
    )
  }
}
