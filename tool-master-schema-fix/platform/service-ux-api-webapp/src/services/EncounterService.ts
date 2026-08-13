import { Schemas } from '@/library-common-resources/schemas'
import type { ListParamsSearchResults } from '@/library-common-resources/validators/domains/Common/entities/listParams/ListParamsSearchResults'
import { EncounterDomain } from '@/library-common-resources/validators/domains/Encounter'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'
import {
  buildOrganizationScopeFilters,
  buildOrgScopedNotFoundError,
  resolveOrganizationNameMap
} from '@/src/lib/routes-helper-functions'

type ClaimDenialCodeItem = {
  code: string
  count: number
  description?: string
}

/**
 * Upper bound on how many same-business-id encounters the by-id detail lookup
 * fetches. A single match is the norm; >1 means the id spans multiple
 * organizations and the caller must disambiguate (see getEncounter). The by-id
 * search is already org-scoped, so the number of duplicates can never exceed the
 * count of accessible organizations — sized to the organizations-index ceiling
 * (OrganizationsController.getOrganizationList) so every duplicate is returned.
 */
const ENCOUNTER_BY_ID_MATCH_LIMIT = 1000

/**
 * Executes encounter queries and maps the results to API response shapes,
 * keeping EncounterController focused on request routing.
 */
export class EncounterService extends BaseEnvironment {
  /**
   * Returns encounters list using validated ListParams.
   */
  async getEncountersWithListParams(
    listParams: EncounterDomain.EncounterGetListParams,
    userContext: UserDomain.UserContext
  ): Promise<EncounterDomain.EncounterGetListResponse> {
    const index = this.appConfigEntity.getEsIndex('claim_encounters')

    // Constrain encounters to the user's accessible organizations (global org
    // picker), excluding orphan records. Detail/by-id encounter endpoints are
    // intentionally unscoped. Denial codes filter, search, and facet through the
    // generic builder against the flat `denial_code_items.code` keyword subfield
    // (denial_code_items is mapped as an ES object, not nested), so no denial-
    // code-specific query construction is required here.
    const scopeFilters = await buildOrganizationScopeFilters(
      this.environment,
      listParams.organizationIds
    )

    const results =
      await this.environment.dataService.searchDocumentsByListParams(
        index,
        listParams,
        userContext,
        { scopeFilters, trackTotalHits: true }
      )
    return this._buildEncounterListResponse(
      results,
      userContext.requestId,
      userContext.userId
    )
  }

  /**
   * Parses encounter hits and maps them to the list-response shape.
   */
  private async _buildEncounterListResponse(
    results: ListParamsSearchResults,
    requestId?: string,
    userId?: string
  ): Promise<EncounterDomain.EncounterGetListResponse> {
    const parsedResponse = results.parseHitsWithMetadata<{
      data: Schemas.ClaimEncounters[]
      distinctData?: EncounterDomain.EncounterGetListResponse['distinctData']
      metadata: EncounterDomain.EncounterGetListResponse['metadata']
    }>(Schemas.validators.claimEncounters.passthrough(), {
      strategy: 'filter'
    })

    const organizationNamesById = await resolveOrganizationNameMap(
      this.environment,
      requestId,
      userId
    )

    return EncounterDomain.validators.EncounterGetListResponseSchema.parse({
      data: parsedResponse.data.map(item =>
        this._withOrganizationName(
          this._mapClaimEncounterToListItem(item),
          organizationNamesById
        )
      ),
      distinctData: parsedResponse.distinctData,
      metadata: parsedResponse.metadata
    })
  }

  /** Attaches the resolved organization display name to a mapped list item. */
  private _withOrganizationName<
    T extends { organizationId?: string; organizationName?: string }
  >(item: T, organizationNamesById: Map<string, string>): T {
    return {
      ...item,
      organizationName: item.organizationId
        ? organizationNamesById.get(item.organizationId)
        : undefined
    }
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
    // Constrain the by-id lookup to the user's accessible organizations (global
    // org picker; empty/absent === all accessible orgs). Matching the list path
    // both excludes orphan/cross-org documents and disambiguates duplicate
    // business ids that span organizations. An explicit `orgId` (chosen from the
    // disambiguation screen) further narrows to a single organization.
    const scopeFilters = await buildOrganizationScopeFilters(
      this.environment,
      organizationIds
    )

    const filter: Record<string, unknown>[] = [
      { term: { id: encounterId } },
      ...scopeFilters
    ]
    if (orgId) {
      filter.push({ term: { organization_id: orgId } })
    }

    const searchResults = await this.environment.dataService.searchDocuments(
      this.appConfigEntity.getEsIndex('claim_encounters'),
      {
        size: ENCOUNTER_BY_ID_MATCH_LIMIT,
        query: { bool: { filter } }
      },
      requestId,
      userId
    )

    const encounters = searchResults.parseHits(
      Schemas.validators.claimEncounters.passthrough()
    )

    if (encounters.length === 0) {
      throw await buildOrgScopedNotFoundError(this.environment, {
        index: this.appConfigEntity.getEsIndex('claim_encounters'),
        unscopedMatch: { term: { id: encounterId } },
        message: `Encounter not found for encounterId=${encounterId}`,
        requestId,
        userId
      })
    }

    const organizationNamesById = await resolveOrganizationNameMap(
      this.environment,
      requestId,
      userId
    )

    // The business id matches encounters in more than one in-scope organization
    // and no `orgId` was provided — return the candidates so the user can pick.
    if (!orgId && encounters.length > 1) {
      return EncounterDomain.validators.EncounterGetResponseSchema.parse({
        matchType: 'ambiguous',
        encounterId,
        matches: encounters.map(candidate =>
          this._mapClaimEncounterToMatchSummary(
            candidate,
            organizationNamesById
          )
        )
      })
    }

    // Denial codes are pre-aggregated at ingest as the union across all of the
    // encounter's claims (paid services suppressed, '(unknown)' sentinel) and
    // stored on the encounter document; the detail mapper reads that stored field
    // (and so does the list), so detail and list agree with no read-time
    // aggregation or per-encounter claims fan-out.
    const detailItem = this._mapClaimEncounterToDetailsItem(encounters[0])

    return EncounterDomain.validators.EncounterGetResponseSchema.parse(
      this._withOrganizationName(detailItem, organizationNamesById)
    )
  }

  /**
   * Maps an encounter document to the lightweight summary shown on the
   * disambiguation screen, enriched with its organization display name.
   */
  private _mapClaimEncounterToMatchSummary(
    encounter: Schemas.ClaimEncounters,
    organizationNamesById: Map<string, string>
  ): EncounterDomain.EncounterMatchSummary {
    const listItem = this._mapClaimEncounterToListItem(encounter)
    const organizationId = encounter.organization_id?.trim() ?? ''

    return {
      id: listItem.id,
      payer: listItem.payer,
      patientId: listItem.patientId,
      patientName: listItem.patientName,
      dateOfService: listItem.dateOfService,
      potentialAmount: listItem.potentialAmount,
      billedAmount: listItem.billedAmount,
      allowedAmount: encounter.service_totals.allowed_amount,
      paidAmount: listItem.paidAmount,
      deniedAmount: listItem.deniedAmount,
      deniedServicesCount: listItem.deniedServicesCount,
      servicesCount: listItem.servicesCount,
      lastUpdated: listItem.lastUpdated,
      status: listItem.status,
      denialCodeItems: listItem.denialCodeItems,
      contractId: listItem.contractId,
      contractName: listItem.contractName,
      appealDeadline: listItem.appealDeadline,
      providerNpi: encounter.provider.npi,
      claimId: encounter.claim_id,
      organizationId,
      organizationName: organizationNamesById.get(organizationId)
    }
  }

  /**
   * Maps a raw ES encounter document to the Encounter list item shape for API response.
   */
  private _mapClaimEncounterToListItem(
    encounter: Schemas.ClaimEncounters
  ): EncounterDomain.EncounterListItem {
    const normalizedStatus = this._normalizeEncounterStatus(
      encounter.claim_status
    )
    // Left undefined when neither check-in nor checkout exists so the UI shows
    // "—" instead of falling back to updated_at, which is not a service date.
    const dateOfService = encounter.checkin ?? encounter.checkout
    const contractId =
      typeof encounter.contract_id === 'string' &&
      encounter.contract_id.trim().length > 0
        ? encounter.contract_id.trim()
        : undefined
    const contractName =
      typeof encounter.contract_name === 'string' &&
      encounter.contract_name.trim().length > 0
        ? encounter.contract_name.trim()
        : undefined
    // The real appeal deadline only — no service-date stub. When absent both
    // Appeal Deadline and Days Until Due (now() − appeal_deadline) show "—",
    // matching the appeal_deadline_computed runtime field, until the pipeline
    // populates appeal_deadline (AI-14346).
    const trimmedAppealDeadline = encounter.appeal_deadline?.trim()
    const appealDeadline =
      trimmedAppealDeadline && trimmedAppealDeadline.length > 0
        ? trimmedAppealDeadline
        : undefined
    const deniedServicesCount =
      typeof encounter.denied_services_count === 'number'
        ? Math.max(0, Math.trunc(encounter.denied_services_count))
        : 0

    return {
      id: encounter.id,
      denialCodeItems: this._resolveEncounterDenialCodeItems(encounter),
      payer: encounter.payer,
      contractId,
      contractName,
      modifiers: encounter.modifiers,
      provisions: encounter.provisions,
      appealDeadline,
      dateOfService,
      potentialAmount: encounter.service_totals.potential_amount ?? 0,
      billedAmount: encounter.service_totals.billed_amount ?? 0,
      paidAmount: encounter.service_totals.paid_amount ?? 0,
      deniedAmount: encounter.service_totals.denied_amount ?? 0,
      lastUpdated: encounter.updated_at,
      deniedServicesCount,
      servicesCount: encounter.service_count,
      status: normalizedStatus,
      patientId: encounter.patient.id,
      // "Last, First Middle" name materialized on the index at ingest.
      patientName: encounter.patient_name_full,
      organizationId: encounter.organization_id
    }
  }

  /**
   * Maps an encounter row to the details response shape. The detail view is
   * sourced entirely from the encounter document — identical to the list item —
   * so the Encounters list and Encounter details stay in perfect parity. Denial
   * codes, contract, denied-services count, and appeal deadline are all
   * inherited from `listItem`; only the detail-only fields are added here.
   */
  private _mapClaimEncounterToDetailsItem(
    encounter: Schemas.ClaimEncounters
  ): EncounterDomain.EncounterGetDetail {
    const listItem = this._mapClaimEncounterToListItem(encounter)
    const patientName = listItem.patientName

    return {
      ...listItem,
      matchType: 'unique',
      organizationId: encounter.organization_id,
      claimId: encounter.claim_id,
      patientName:
        patientName && patientName.length > 0 ? patientName : undefined,
      providerNpi: encounter.provider.npi,
      allowedAmount: encounter.service_totals.allowed_amount,
      // Deprecated alias kept for older API clients; it mirrors the
      // encounter-sourced value already on `listItem`.
      contractPolicyPlanId: listItem.contractId
    }
  }

  private _resolveEncounterDenialCodeItems(
    encounter: Schemas.ClaimEncounters
  ): ClaimDenialCodeItem[] | undefined {
    const richItems = encounter.denial_code_items

    if (Array.isArray(richItems) && richItems.length > 0) {
      const normalizedItems = richItems
        .map(item => ({
          code: item.code.trim(),
          count: Math.max(0, Math.trunc(item.count)),
          description: item.description?.trim() || undefined
        }))
        .filter(item => item.code.length > 0)

      return normalizedItems.length > 0 ? normalizedItems : undefined
    }

    return undefined
  }

  /**
   * Normalizes raw claim status string to a valid EncounterStatus enum value,
   * defaulting to 'created' when unrecognized. MUST mirror the
   * claim_status_computed runtime field in EncounterFieldsMetadata, which applies
   * the same normalization in ES so the Status column's display, filter, sort,
   * and search all agree.
   */
  private _normalizeEncounterStatus(
    claimStatus: string
  ): EncounterDomain.EncounterStatus {
    const normalized = claimStatus.trim().toLowerCase()
    const parsedStatus =
      EncounterDomain.validators.EncounterStatusSchema.safeParse(normalized)

    return parsedStatus.success ? parsedStatus.data : 'created'
  }
}
