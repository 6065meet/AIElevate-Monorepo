import type { ClaimsV2Domain } from '@/library-common-resources/validators/domains/ClaimsV2'
import type { ServiceDomain } from '@/library-common-resources/validators/domains/Service'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'
import { buildOrganizationScopeFilters } from '@/src/lib/routes-helper-functions'

/**
 * Orchestrates claims v2 endpoints by delegating query execution and data
 * mapping to ClaimsV2Service, keeping this class focused on request routing.
 */
export class ClaimsV2Controller extends BaseEnvironment {
  /**
   * Returns claims v2 list using validated ListParams.
   */
  async getClaimsWithListParams(
    listParams: ClaimsV2Domain.ClaimsV2GetListParams,
    userContext: UserDomain.UserContext
  ): Promise<ClaimsV2Domain.ClaimsV2GetListResponse> {
    const normalizedListParams =
      this.environment.claimsV2Service.normalizeListParamsSortFields(listParams)

    return this.environment.claimsV2Service.searchClaimsWithListParams(
      normalizedListParams,
      userContext
    )
  }

  /**
   * Returns claims v2 list for a specific encounter using validated ListParams.
   */
  async getClaimsForEncounterWithListParams(
    encounterId: string,
    listParams: ClaimsV2Domain.ClaimsV2GetListParams,
    userContext: UserDomain.UserContext
  ): Promise<ClaimsV2Domain.ClaimsV2GetListResponse> {
    const scopedListParams =
      this.environment.claimsV2Service.appendEncounterScopeFilter(
        listParams,
        encounterId
      )
    const normalizedListParams =
      this.environment.claimsV2Service.normalizeListParamsSortFields(
        scopedListParams
      )

    return this.environment.claimsV2Service.searchClaimsWithListParams(
      normalizedListParams,
      userContext
    )
  }

  /**
   * Returns services for a specific claim using validated ListParams.
   */
  async getClaimServicesWithListParams(
    claimId: string,
    listParams: ServiceDomain.ServiceGetListParams,
    userContext: UserDomain.UserContext,
    organizationIds?: unknown
  ): Promise<ServiceDomain.ServiceGetListResponse> {
    // Scope the claim scope-id lookup to the user's accessible orgs so a claim
    // outside the active selection resolves to "not found" rather than leaking
    // its business id (the services query itself is org-scoped downstream).
    const scopeFilters = await buildOrganizationScopeFilters(
      this.environment,
      organizationIds
    )
    return this.environment.claimsV2Service.getClaimServicesFromClaim(
      claimId,
      listParams,
      userContext,
      scopeFilters
    )
  }

  /**
   * Returns a single claim by ID.
   */
  async getClaim(
    claimId: string,
    requestId?: string,
    userId?: string,
    organizationIds?: unknown
  ): Promise<ClaimsV2Domain.ClaimsV2GetResponse> {
    const scopeFilters = await buildOrganizationScopeFilters(
      this.environment,
      organizationIds
    )
    return this.environment.claimController.getClaim(
      claimId,
      requestId,
      userId,
      scopeFilters
    )
  }

  /**
   * Returns the claim-level EDI file metadata for the Files tab.
   */
  async getClaimFiles(
    claimId: string,
    requestId?: string,
    userId?: string,
    organizationIds?: unknown
  ): Promise<ClaimsV2Domain.ClaimsV2ClaimFilesGetResponse> {
    const scopeFilters = await buildOrganizationScopeFilters(
      this.environment,
      organizationIds
    )
    return this.environment.claimsV2Service.getClaimFiles(
      claimId,
      requestId,
      userId,
      scopeFilters
    )
  }

  /**
   * Returns the binary payload for the claim-level EDI file.
   */
  async downloadClaimFile(
    claimId: string,
    fileId: string,
    requestId?: string,
    userId?: string,
    organizationIds?: unknown
  ): Promise<{ filename: string; mimeType: string; content: Uint8Array }> {
    const scopeFilters = await buildOrganizationScopeFilters(
      this.environment,
      organizationIds
    )
    return this.environment.claimsV2Service.downloadClaimFile(
      claimId,
      fileId,
      requestId,
      userId,
      scopeFilters
    )
  }
}
