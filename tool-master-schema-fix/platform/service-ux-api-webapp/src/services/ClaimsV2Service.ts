import {
  getExceptionMessage,
  NotFoundError
} from '@/library-common-resources/errors/exceptions'
import type { Schemas } from '@/library-common-resources/schemas'
import { ClaimBaseSchema } from '@/library-common-resources/validators/domains/Claim/entities'
import { ClaimsV2Domain } from '@/library-common-resources/validators/domains/ClaimsV2'
import { ListParamsSearchResults } from '@/library-common-resources/validators/domains/Common/entities/listParams/ListParamsSearchResults'
import type { EsQuery } from '@/library-common-resources/validators/domains/Common/entities/listParams/ListParamsToEsQuery'
import { ListParamsToEsQuery } from '@/library-common-resources/validators/domains/Common/entities/listParams/ListParamsToEsQuery'
import { ServiceDomain } from '@/library-common-resources/validators/domains/Service'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'
import {
  buildOrganizationScopeFilters,
  buildOrgScopedNotFoundError,
  type EsQueryParamsShape,
  resolveOrganizationNameMap
} from '@/src/lib/routes-helper-functions'

// ClaimWithComputedFields extends Schemas.Claim with ES document metadata that is
// injected by parseHitsWithMetadata but is not part of the stored document schema.
// contract_id, contract_name, appeal_deadline, appeal_status, denied_services_count,
// services_count, tags and denial_code_items are already optional properties of
// Schemas.Claim (see claim.json).
type ClaimWithComputedFields = Schemas.Claim & {
  // _id is the raw ES document metadata ID injected by parseHitsWithMetadata.
  // It is intentionally not part of the document schema.
  _id?: string
}

type ClaimsV2FilterExpression = NonNullable<
  ClaimsV2Domain.ClaimsV2GetListParams['filter']
>[number]

type ServiceFilterExpression = NonNullable<
  ServiceDomain.ServiceGetListParams['filter']
>[number]

const CLAIM_EDI_FILE_ID = 'x12_837'
const CLAIM_EDI_FILE_TYPE: ClaimsV2Domain.ClaimsV2ClaimFileType = 'EDI'

/**
 * Minimum confidence score threshold for the "high confidence" claims filter.
 * Must stay in sync with KpiWelcomeService.handleHighConfidenceClaims which
 * computes the count shown on the dashboard welcome message.
 * The virtual filter field `high_confidence` (see ClaimsV2FieldsMetadata) is
 * stripped by _stripHighConfidenceFromListParams before reaching ListParamsToEsQuery,
 * then replaced with this nested query.
 */
export const HIGH_CONFIDENCE_SCORE_THRESHOLD = 0.8
const HIGH_CONFIDENCE_NESTED_PATH = 'services'
const HIGH_CONFIDENCE_CONFIDENCE_FIELD =
  'services.recommendation.confidence_score'
const HIGH_CONFIDENCE_FILTER_FIELD = 'high_confidence'

const CLAIMS_V2_SORT_FIELD_ALIASES: Record<string, string> = {
  id: 'id',
  payerId: 'payer.id',
  payerName: 'payer.name',
  // AG Grid sends the UI column id; normalize it to the ES keyword field.
  encounterId: 'encounter.id',
  dateOfService: 'encounter.checkin',
  date_of_service: 'encounter.checkin',
  daysUntilDue: 'appeal_deadline',
  appealDeadline: 'appeal_deadline',
  appeal_deadline: 'appeal_deadline',
  potentialAmount: 'service_totals.potential_amount',
  potential_amount: 'service_totals.potential_amount',
  deniedServicesCount: 'denied_services_count',
  denied_services_count: 'denied_services_count',
  servicesCount: 'services_count',
  services_count: 'services_count',
  'services.id': 'services_count',
  lastUpdated: 'updated_at',
  patientId: 'patient.id',
  patientName: 'patient.lastname',
  'patient.name': 'patient.lastname'
}

/**
 * Handles claims v2 data access and query execution.
 * Responsible for building ES queries, executing them, and mapping raw results
 * to domain-typed responses — keeping ClaimsV2Controller a thin orchestrator.
 */
export class ClaimsV2Service extends BaseEnvironment {
  /**
   * Translates UI column IDs and legacy field aliases to actual ES field names before querying.
   */
  normalizeListParamsSortFields(
    listParams: ClaimsV2Domain.ClaimsV2GetListParams
  ): ClaimsV2Domain.ClaimsV2GetListParams {
    if (!listParams.sort || listParams.sort.length === 0) {
      return listParams
    }

    return {
      ...listParams,
      sort: listParams.sort.map(([field, direction]) => [
        CLAIMS_V2_SORT_FIELD_ALIASES[field] ?? field,
        direction
      ])
    }
  }

  /**
   * Appends the required path-param encounter scope to user-provided ListParams filters.
   * ListParams validates and maps incoming filters, but this endpoint still needs an
   * additional server-enforced encounter constraint from the route parameter.
   */
  appendEncounterScopeFilter(
    listParams: ClaimsV2Domain.ClaimsV2GetListParams,
    encounterId: string
  ): ClaimsV2Domain.ClaimsV2GetListParams {
    const encounterFilter: ClaimsV2FilterExpression = {
      field: 'encounter.id',
      operator: 'eq',
      value: encounterId
    }

    return {
      ...listParams,
      filter: [...(listParams.filter ?? []), encounterFilter]
    }
  }

  /**
   * Resolves the business claim ID stored on claim service rows from the claim document.
   */
  async getClaimServicesScopeId(
    claimId: string,
    requestId?: string,
    userId?: string,
    scopeFilters?: EsQuery[]
  ): Promise<string> {
    // When org scope is enforced (beta callers), resolve the claim through an
    // org-scoped search so a claim outside the caller's accessible orgs reads as
    // "not found" instead of leaking its business id. Legacy callers without
    // scopeFilters keep the unscoped getDocument behavior.
    let claimSource: Record<string, unknown> | null
    if (scopeFilters && scopeFilters.length > 0) {
      claimSource = await this.environment.dataService.getScopedDocumentSource(
        this.appConfigEntity.getEsIndex('claims'),
        claimId,
        scopeFilters,
        requestId,
        userId
      )
    } else {
      const claimDocument = await this.environment.dataService.getDocument(
        this.appConfigEntity.getEsIndex('claims'),
        claimId,
        requestId,
        userId
      )
      claimSource = claimDocument.properties
    }

    if (!claimSource) {
      throw await buildOrgScopedNotFoundError(this.environment, {
        index: this.appConfigEntity.getEsIndex('claims'),
        unscopedMatch: { ids: { values: [claimId] } },
        message: `Claim not found for claimId=${claimId}`,
        requestId,
        userId
      })
    }

    const parsedClaimDocument = ClaimBaseSchema.passthrough().parse(claimSource)

    return parsedClaimDocument.id
  }

  /**
   * Returns all service lines embedded on a parent claim document.
   * The claim-scoped services endpoint should reflect the full `services[]`
   * payload instead of the denormalized claim_services index, which can lag
   * behind or contain only denied service rows.
   */
  async getClaimServicesFromClaim(
    claimId: string,
    listParams: ServiceDomain.ServiceGetListParams,
    userContext: UserDomain.UserContext,
    scopeFilters?: EsQuery[]
  ): Promise<ServiceDomain.ServiceGetListResponse> {
    const claim = await this.environment.claimController.getClaim(
      claimId,
      userContext.requestId,
      userContext.userId,
      scopeFilters
    )

    const page = listParams.page ?? 1
    const size = listParams.size ?? 50
    const services = claim.services ?? []
    const start = (page - 1) * size
    const pagedServices = services.slice(start, start + size)

    const data = pagedServices.map(service =>
      this.environment.serviceV2Service.mapServiceToListItem(
        this._mapClaimServiceToClaimServiceDocument(claim, service),
        {
          claimDocumentId: claimId,
          providerNpi: claim.provider?.npi
        }
      )
    )

    return ServiceDomain.validators.ServiceGetListResponseSchema.parse({
      data,
      metadata: {
        pagination: {
          type: 'offset',
          page,
          size,
          total: services.length,
          totalPages: Math.ceil(services.length / size),
          hasMore: start + size < services.length
        },
        filter: listParams.filter ?? [],
        filterOr: listParams.filterOr ?? [],
        sort: listParams.sort ?? []
      }
    })
  }

  /**
   * Appends the required path-param claim scope to user-provided service ListParams filters.
   */
  appendClaimServicesScopeFilter(
    listParams: ServiceDomain.ServiceGetListParams,
    claimId: string
  ): ServiceDomain.ServiceGetListParams {
    const claimFilter: ServiceFilterExpression = {
      field: 'claim_id',
      operator: 'eq',
      value: claimId
    }

    return {
      ...listParams,
      filter: [...(listParams.filter ?? []), claimFilter]
    }
  }

  /**
   * Converts an embedded claim service into the denormalized claim_services
   * shape consumed by the shared service list-item mapper.
   */
  private _mapClaimServiceToClaimServiceDocument(
    claim: ClaimsV2Domain.ClaimsV2GetResponse,
    service: NonNullable<ClaimsV2Domain.ClaimsV2GetResponse['services']>[number]
  ): Schemas.ClaimServices {
    const adjustmentCodes = service.adjustments ?? []
    const carcCodes = adjustmentCodes
      .map(adjustment => adjustment.carc_code)
      .filter((code): code is string => !!code)
    const rarcCodes = adjustmentCodes
      .map(adjustment => adjustment.rarc_code)
      .filter((code): code is string => !!code)
    return {
      id: service.id,
      claim_id: claim.id,
      organization_id: claim.organization_id,
      encounter_id: claim.encounter.id,
      patient: claim.patient,
      patient_name_full: this._formatPatientName(claim.patient),
      payer: claim.payer,
      claim_status: claim.status,
      appeal_status: claim.appeal_status,
      appeal_deadline: claim.appeal_deadline,
      dates: service.dates,
      payment: service.payment,
      procedure: service.procedure,
      diagnosis: service.diagnosis,
      carc_codes: carcCodes.length > 0 ? carcCodes : undefined,
      rarc_codes: rarcCodes.length > 0 ? rarcCodes : undefined,
      // Read straight through from the claim document's embedded service line,
      // where ingest pre-aggregates it (same rule and same value as the
      // claim_services row). Never re-derive from `adjustments` here: denial-code
      // aggregation is owned by the ingest pipeline so every surface reads one
      // computed value. Absent on claim documents indexed before the per-service
      // field existed — those need the backfill, not a read-time fallback.
      denial_code_items: service.denial_code_items,
      adjustments: service.adjustments,
      coverage: service.coverage,
      recommendation: service.recommendation,
      created_at: claim.created_at,
      updated_at: claim.updated_at,
      source_modified_at: claim.source_modified_at,
      contract_id: claim.contract_id,
      contract_name: claim.contract_name,
      modifiers: claim.modifiers,
      provisions: claim.provisions
    }
  }

  /**
   * Formats a patient name to match the claim_services patient_name_full field.
   */
  private _formatPatientName(patient: {
    firstname: string
    middlename?: string
    lastname: string
  }): string {
    return [
      patient.lastname,
      [patient.firstname, patient.middlename].filter(Boolean).join(' ')
    ]
      .filter(Boolean)
      .join(', ')
  }

  /**
   * Executes a claims v2 ListParams query and maps ES hits to list items.
   *
   * Denial codes filter, search, and facet through the generic builder against
   * the flat `denial_code_items.code` keyword subfield (denial_code_items is
   * mapped as an ES `object`, not `nested`), so no denial-code-specific query
   * construction is required. Only the virtual `high_confidence` filter still
   * needs a nested query the generic builder cannot emit.
   */
  async searchClaimsWithListParams(
    listParams: ClaimsV2Domain.ClaimsV2GetListParams,
    userContext: UserDomain.UserContext
  ): Promise<ClaimsV2Domain.ClaimsV2GetListResponse> {
    // Strip the virtual `high_confidence` filter before passing to the generic
    // query builder — it maps to a nested query the builder cannot emit.
    const strippedHighConfidence =
      this._stripHighConfidenceFromListParams(listParams)
    const hasHighConfidenceFilter =
      strippedHighConfidence.hasHighConfidenceFilter

    // Constrain claims to the user's accessible organizations (global org picker),
    // excluding orphan records. Encounter-scoped claims requests run through here too.
    const scopeFilters = await buildOrganizationScopeFilters(
      this.environment,
      listParams.organizationIds
    )

    // Optional single-organization narrowing (detail sub-resources such as an
    // encounter's claims): pin the query to one organization so a business id that
    // spans organizations can't pull in another org's claims. Mirrors getEncounter
    // and the recovery-timeline endpoint, and is applied on top of the picker scope.
    if (typeof listParams.orgId === 'string' && listParams.orgId.length > 0) {
      scopeFilters.push({
        term: { organization_id: { value: listParams.orgId } }
      })
    }

    // EsQueryParams is not exported; annotate as the structurally-compatible
    // EsQueryParamsShape so we can inject the high_confidence nested query below.
    const esQuery: EsQueryParamsShape = ListParamsToEsQuery.extractAll(
      strippedHighConfidence.listParams,
      {
        scopeFilters,
        trackTotalHits: true
      }
    )

    // Inject the nested high-confidence filter when the caller provided one.
    if (hasHighConfidenceFilter) {
      const highConfidenceNestedQuery = this._buildHighConfidenceFilterQuery()
      const existingQuery = esQuery.query
      esQuery.query = {
        bool: {
          must: [existingQuery, highConfidenceNestedQuery]
        }
      }
    }

    try {
      const rawResults = await this.environment.dataService.searchRawDocuments(
        this.appConfigEntity.getEsIndex('claims'),
        esQuery,
        userContext.requestId,
        userContext.userId
      )

      const results = new ListParamsSearchResults(
        rawResults,
        strippedHighConfidence.listParams,
        { executedEsQuery: esQuery }
      )

      const parsedResponse = results.parseHitsWithMetadata<{
        data: ClaimWithComputedFields[]
        distinctData?: ClaimsV2Domain.ClaimsV2GetListResponse['distinctData']
        metadata: ClaimsV2Domain.ClaimsV2GetListResponse['metadata']
      }>(ClaimBaseSchema.passthrough(), {
        strategy: 'filter'
      })

      const organizationNamesById = await resolveOrganizationNameMap(
        this.environment,
        userContext.requestId,
        userContext.userId
      )

      return ClaimsV2Domain.validators.ClaimsV2GetListResponseSchema.parse({
        data: parsedResponse.data.map(item => {
          const listItem = this._mapClaimToListItem(item)
          return {
            ...listItem,
            organizationName: listItem.organizationId
              ? organizationNamesById.get(listItem.organizationId)
              : undefined
          }
        }),
        distinctData: parsedResponse.distinctData,
        metadata: parsedResponse.metadata
      })
    } catch (error) {
      this.logger.error({
        message: 'Failed to search claims v2 with list params',
        requestId: userContext.requestId ?? 'unknown',
        userId: userContext.userId ?? 'unknown',
        metadata: { error: getExceptionMessage(error) }
      })
      throw error
    }
  }

  /**
   * Returns the claim-level EDI file metadata for the Files tab.
   */
  async getClaimFiles(
    claimId: string,
    requestId?: string,
    userId?: string,
    scopeFilters?: EsQuery[]
  ): Promise<ClaimsV2Domain.ClaimsV2ClaimFilesGetResponse> {
    const claim = await this.environment.claimController.getClaim(
      claimId,
      requestId,
      userId,
      scopeFilters
    )

    if (!claim.recommendation?.x12_837) {
      return ClaimsV2Domain.validators.ClaimsV2ClaimFilesGetResponseSchema.parse(
        []
      )
    }

    return ClaimsV2Domain.validators.ClaimsV2ClaimFilesGetResponseSchema.parse([
      {
        id: CLAIM_EDI_FILE_ID,
        filename: `Claim_${claim.id}.edi`,
        type: CLAIM_EDI_FILE_TYPE,
        uploadedAt: claim.recommendation.created_at
      }
    ])
  }

  /**
   * Returns the binary payload for the claim-level EDI file.
   * Throws NotFoundError when the requested fileId is not the known EDI file.
   */
  async downloadClaimFile(
    claimId: string,
    fileId: string,
    requestId?: string,
    userId?: string,
    scopeFilters?: EsQuery[]
  ): Promise<{
    filename: string
    mimeType: string
    content: Uint8Array
  }> {
    if (fileId !== CLAIM_EDI_FILE_ID) {
      throw new NotFoundError(`Claim file not found: ${fileId}`)
    }

    const { filename, content, mimeType } =
      await this.environment.claimController.getClaimEDIBuffer(
        claimId,
        requestId,
        userId,
        scopeFilters
      )

    return {
      filename,
      mimeType,
      content: Buffer.from(content, 'utf-8')
    }
  }

  /**
   * Strips the virtual `high_confidence` filter expression from listParams.
   * Returns the cleaned params and whether the filter was present so the caller
   * can inject the equivalent nested confidence-score range query.
   */
  private _stripHighConfidenceFromListParams(
    listParams: ClaimsV2Domain.ClaimsV2GetListParams
  ): {
    listParams: ClaimsV2Domain.ClaimsV2GetListParams
    hasHighConfidenceFilter: boolean
  } {
    const hasHighConfidenceFilter = (listParams.filter ?? []).some(
      expr => 'field' in expr && expr.field === HIGH_CONFIDENCE_FILTER_FIELD
    )

    if (!hasHighConfidenceFilter) {
      return { listParams, hasHighConfidenceFilter: false }
    }

    const cleanedFilter = (listParams.filter ?? []).filter(
      expr => !('field' in expr && expr.field === HIGH_CONFIDENCE_FILTER_FIELD)
    )

    return {
      listParams: { ...listParams, filter: cleanedFilter },
      hasHighConfidenceFilter: true
    }
  }

  /**
   * Builds a nested ES query clause that matches claims with at least one service
   * whose confidence_score meets HIGH_CONFIDENCE_SCORE_THRESHOLD.
   * Mirrors the query used in KpiWelcomeService.handleHighConfidenceClaims.
   */
  private _buildHighConfidenceFilterQuery(): Record<string, unknown> {
    return {
      nested: {
        path: HIGH_CONFIDENCE_NESTED_PATH,
        query: {
          range: {
            [HIGH_CONFIDENCE_CONFIDENCE_FIELD]: {
              gte: HIGH_CONFIDENCE_SCORE_THRESHOLD,
              lte: 1
            }
          }
        }
      }
    }
  }

  /**
   * Maps a raw ES claim document to the ClaimsV2 list item shape for API response.
   */
  private _mapClaimToListItem(
    claim: ClaimWithComputedFields
  ): ClaimsV2Domain.ClaimsV2ListItem {
    // "Last, First Middle" name is materialized on the index at ingest; the
    // patient id is the only fallback when it is absent.
    const patientName = claim.patient_name_full

    // Denial codes are pre-aggregated at ingest (paid services suppressed,
    // '(unknown)' sentinel applied) and stored on the claim document; the
    // denial_code_items.code keyword subfield backs filter/search/facet. Display
    // reads the stored field directly — no read-time aggregation — so the column
    // and the filter are, by construction, the same value.
    const denialCodeItems = claim.denial_code_items ?? []

    return {
      id: claim._id ?? claim.id,
      claimId: claim.id,
      denialCodeItems: denialCodeItems.length > 0 ? denialCodeItems : undefined,
      encounter: {
        id: claim.encounter.id
      },
      payer: claim.payer,
      contractId: ClaimsV2Domain.computedFields.resolveClaimContractId(claim),
      contractName:
        ClaimsV2Domain.computedFields.resolveClaimContractName(claim),
      modifiers: claim.modifiers,
      provisions: claim.provisions,
      // date_of_service is not a separate ES field; encounter.checkin (or
      // checkout) is the canonical source. Left undefined when neither exists so
      // the UI shows "—" instead of falling back to updated_at, which is not a
      // service date and isn't searchable/sortable as one.
      dateOfService: claim.encounter.checkin ?? claim.encounter.checkout,
      // The real appeal deadline only — no service-date stub. When absent both
      // Appeal Deadline and Days Until Due (now() − appeal_deadline) show "—",
      // matching the appeal_deadline_computed runtime field, until the pipeline
      // populates appeal_deadline (AI-14346).
      appealDeadline:
        ClaimsV2Domain.computedFields.resolveClaimAppealDeadline(claim),
      potentialAmount:
        ClaimsV2Domain.computedFields.resolveClaimPotentialAmount(claim),
      appealStatus:
        ClaimsV2Domain.computedFields.resolveClaimAppealStatus(claim),
      deniedServicesCount:
        ClaimsV2Domain.computedFields.resolveClaimDeniedServicesCount(claim),
      servicesCount:
        ClaimsV2Domain.computedFields.resolveClaimServicesCount(claim),
      lastUpdated: claim.updated_at,
      // The "Last Updated" column shows the source system's last-modified time.
      sourceModifiedAt: claim.source_modified_at,
      patient: {
        id: claim.patient.id,
        name: patientName || claim.patient.id
      },
      organizationId: claim.organization_id
    }
  }

  // Appeal status, contract id/name, appeal deadline, potential amount, and the
  // service counts are derived by the shared `ClaimsV2Domain.computedFields`
  // helpers so the claims list and the claim detail page (web `ClaimEntity`)
  // never drift. The appeal-status normalization there mirrors the
  // appeal_status_computed ES runtime field in ClaimsV2FieldsMetadata.
}
