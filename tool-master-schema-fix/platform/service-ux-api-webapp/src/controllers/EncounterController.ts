import type { EncounterDomain } from '@/library-common-resources/validators/domains/Encounter'
import type { RecoveryTimelineDomain } from '@/library-common-resources/validators/domains/RecoveryTimeline'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'

/**
 * Orchestrates encounter endpoints by delegating query execution and data
 * mapping to EncounterService, keeping this class focused on request routing.
 */
export class EncounterController extends BaseEnvironment {
  /**
   * Returns encounters list using validated ListParams.
   */
  async getEncountersWithListParams(
    listParams: EncounterDomain.EncounterGetListParams,
    userContext: UserDomain.UserContext
  ): Promise<EncounterDomain.EncounterGetListResponse> {
    return this.environment.encounterService.getEncountersWithListParams(
      listParams,
      userContext
    )
  }

  /**
   * Returns a single encounter by id.
   */
  async getEncounter(
    encounterId: string,
    requestId?: string,
    userId?: string,
    organizationIds?: unknown,
    orgId?: string
  ): Promise<EncounterDomain.EncounterGetResponse> {
    return this.environment.encounterService.getEncounter(
      encounterId,
      requestId,
      userId,
      organizationIds,
      orgId
    )
  }

  /**
   * Returns the recovery timeline for all service lines in an encounter.
   */
  async getRecoveryTimelineByEncounter(
    encounterId: string,
    userContext: UserDomain.UserContext,
    organizationIds?: unknown,
    orgId?: string
  ): Promise<RecoveryTimelineDomain.RecoveryTimelineResponse> {
    const services =
      await this.environment.recoveryTimelineService.getServicesForEncounter(
        encounterId,
        userContext,
        organizationIds,
        orgId
      )

    const claimEsIdMap =
      await this.environment.recoveryTimelineService.resolveClaimEsIdMap(
        services,
        userContext,
        organizationIds,
        orgId
      )

    return this.environment.recoveryTimelineService.buildTimeline(
      services,
      claimEsIdMap
    )
  }
}
