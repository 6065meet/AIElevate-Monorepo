import { NotFoundError } from '@/library-common-resources/errors/exceptions'
import { Schemas } from '@/library-common-resources/schemas'
import { ListParamsSearchResults } from '@/library-common-resources/validators/domains/Common/entities/listParams/ListParamsSearchResults'
import { ListParamsToEsQuery } from '@/library-common-resources/validators/domains/Common/entities/listParams/ListParamsToEsQuery'
import { ServiceDomain } from '@/library-common-resources/validators/domains/Service'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'
import {
  buildOrganizationScopeFilters,
  buildOrgScopedNotFoundError,
  resolveOrganizationNameMap
} from '@/src/lib/routes-helper-functions'

// The raw ES `_source` shape. appeal_status / appeal_deadline are now declared
// on the claim_services schema (nullable), so no local augmentation is needed.
type ClaimServiceWithComputedFields = Schemas.ClaimServices

type ClaimDocumentLookup = {
  claimId: string
  organizationId: string
}

const SERVICES_INDEX = 'claim_services'

function getClaimDocumentLookupKey({
  claimId,
  organizationId
}: ClaimDocumentLookup): string {
  return JSON.stringify([organizationId, claimId])
}

/**
 * Upper bound on how many same-business-id services the by-id detail lookup
 * fetches. >1 means the id spans multiple organizations and the caller must
 * disambiguate (see getService). The by-id search is already org-scoped, so the
 * number of duplicates can never exceed the count of accessible organizations —
 * sized to the organizations-index ceiling
 * (OrganizationsController.getOrganizationList) so every duplicate is returned.
 */
const SERVICE_BY_ID_MATCH_LIMIT = 1000

/**
 * Owns the heavy lifting for the Claim Flow v2 services list/detail endpoints:
 * building the ES query (org scoping), executing it, and mapping documents to
 * the API list-item shape. The controller is a thin facade that delegates here.
 */
export class ServiceV2Service extends BaseEnvironment {
  /**
   * Executes a services ListParams query and maps ES hits to list items.
   */
  async searchServicesWithListParams(
    listParams: ServiceDomain.ServiceGetListParams,
    userContext: UserDomain.UserContext
  ): Promise<ServiceDomain.ServiceGetListResponse> {
    // Constrain to the user's accessible organizations (global org picker),
    // excluding orphan records. Detail/by-id endpoints are intentionally unscoped.
    const scopeFilters = await buildOrganizationScopeFilters(
      this.environment,
      listParams.organizationIds
    )

    // Optional single-organization narrowing (detail sub-resources such as a
    // claim's services): pin the query to one organization so a business id
    // that spans organizations can't pull in another org's service rows.
    // Mirrors the ClaimsV2Service list and the recovery-timeline endpoint,
    // and is applied on top of the picker scope.
    if (typeof listParams.orgId === 'string' && listParams.orgId.length > 0) {
      scopeFilters.push({
        term: { organization_id: { value: listParams.orgId } }
      })
    }

    const esQuery = ListParamsToEsQuery.extractAll(listParams, {
      scopeFilters,
      trackTotalHits: true
    })

    const rawResults = await this.environment.dataService.searchRawDocuments(
      this.appConfigEntity.getEsIndex(SERVICES_INDEX),
      esQuery,
      userContext.requestId,
      userContext.userId
    )

    const results = new ListParamsSearchResults(rawResults, listParams, {
      executedEsQuery: esQuery
    })

    // distinctData + pagination come from the standard parser; row data is
    // mapped from the raw hits below so each list item can carry the parent
    // claim's document id resolved from the batched lookup.
    const parsed = results.parseHitsWithMetadata<{
      data: ClaimServiceWithComputedFields[]
      distinctData?: ServiceDomain.ServiceGetListResponse['distinctData']
      metadata: ServiceDomain.ServiceGetListResponse['metadata']
    }>(Schemas.validators.claimServices.passthrough(), {
      strategy: 'filter'
    })

    const serviceSchema = Schemas.validators.claimServices.passthrough()
    const hits = results.getHits()

    // Resolve each row's business claim_id to the parent claim's ES document _id
    // (a unique handle) in a single batched query, so list items can carry it for
    // claim-keyed actions like the EDI download. See _resolveClaimDocumentIds.
    const claimDocumentIdByLookupKey = await this._resolveClaimDocumentIds(
      hits.flatMap(hit => {
        const source = hit._source as {
          claim_id?: string
          organization_id?: string
        }
        return source.claim_id && source.organization_id
          ? [
              {
                claimId: source.claim_id,
                organizationId: source.organization_id
              }
            ]
          : []
      }),
      userContext.requestId,
      userContext.userId
    )

    // Provider NPI lives on the parent encounter (claim_services doesn't carry
    // it). Resolve it by encounter_id in a single batched query — display only.
    // ES sort/filter can't reach a cross-document field, so the Provider NPI
    // filter is intentionally absent until the pipeline denormalizes it onto
    // claim_services (AI-14346).
    const providerNpiByEncounterId = await this._resolveEncounterProviderNpis(
      hits.flatMap(hit => {
        const encounterId = (hit._source as { encounter_id?: string })
          .encounter_id
        return encounterId ? [encounterId] : []
      }),
      userContext.requestId,
      userContext.userId
    )

    const organizationNamesById = await resolveOrganizationNameMap(
      this.environment,
      userContext.requestId,
      userContext.userId
    )

    const data = hits.flatMap(hit => {
      const source = serviceSchema.safeParse(hit._source)
      if (!source.success) {
        return []
      }
      const service = source.data as ClaimServiceWithComputedFields
      const listItem = this.mapServiceToListItem(service, {
        claimDocumentId: claimDocumentIdByLookupKey.get(
          getClaimDocumentLookupKey({
            claimId: service.claim_id,
            organizationId: service.organization_id
          })
        ),
        providerNpi: service.encounter_id
          ? providerNpiByEncounterId.get(service.encounter_id)
          : undefined
      })
      return [
        {
          ...listItem,
          organizationName: listItem.organizationId
            ? organizationNamesById.get(listItem.organizationId)
            : undefined
        }
      ]
    })

    return ServiceDomain.validators.ServiceGetListResponseSchema.parse({
      data,
      distinctData: parsed.distinctData,
      metadata: parsed.metadata
    })
  }

  /**
   * Returns a single service by id, mapped to the same list-item shape.
   */
  async getService(
    serviceId: string,
    requestId?: string,
    userId?: string,
    organizationIds?: unknown,
    orgId?: string,
    claimId?: string
  ): Promise<ServiceDomain.ServiceGetResponse> {
    const scopeFilters = await buildOrganizationScopeFilters(
      this.environment,
      organizationIds
    )

    const filter: Record<string, unknown>[] = [
      { term: { id: serviceId } },
      ...scopeFilters
    ]
    if (orgId) {
      filter.push({ term: { organization_id: orgId } })
    }

    const rawResults = await this.environment.dataService.searchRawDocuments(
      this.appConfigEntity.getEsIndex(SERVICES_INDEX),
      {
        size: SERVICE_BY_ID_MATCH_LIMIT,
        query: { bool: { filter } }
      },
      requestId,
      userId
    )

    const services = rawResults.hits.hits
      .map(hit =>
        Schemas.validators.claimServices.passthrough().safeParse(hit._source)
      )
      .flatMap(result =>
        result.success ? [result.data as ClaimServiceWithComputedFields] : []
      )

    if (services.length === 0) {
      const notFoundError = await buildOrgScopedNotFoundError(
        this.environment,
        {
          index: this.appConfigEntity.getEsIndex(SERVICES_INDEX),
          unscopedMatch: { term: { id: serviceId } },
          message: `Service not found for serviceId=${serviceId}`,
          requestId,
          userId
        }
      )

      if (claimId) {
        const fallback = await this._getServiceFromClaim(
          claimId,
          serviceId,
          requestId,
          userId,
          organizationIds
        )

        if (fallback) {
          return fallback
        }
      }

      throw notFoundError
    }

    const organizationNamesById = await resolveOrganizationNameMap(
      this.environment,
      requestId,
      userId
    )

    // The business id matches services in more than one in-scope organization
    // and no `orgId` was provided — return the candidates so the user can pick.
    if (!orgId && services.length > 1) {
      return ServiceDomain.validators.ServiceGetResponseSchema.parse({
        matchType: 'ambiguous',
        serviceId,
        matches: services.map(candidate =>
          this._mapServiceToMatchSummary(candidate, organizationNamesById)
        )
      })
    }

    const service = services[0]
    const claimDocumentIdByLookupKey = await this._resolveClaimDocumentIds(
      [
        {
          claimId: service.claim_id,
          organizationId: service.organization_id
        }
      ],
      requestId,
      userId
    )
    const providerNpiByEncounterId = await this._resolveEncounterProviderNpis(
      service.encounter_id ? [service.encounter_id] : [],
      requestId,
      userId
    )

    return ServiceDomain.validators.ServiceGetResponseSchema.parse({
      ...this.mapServiceToListItem(service, {
        claimDocumentId: claimDocumentIdByLookupKey.get(
          getClaimDocumentLookupKey({
            claimId: service.claim_id,
            organizationId: service.organization_id
          })
        ),
        providerNpi: service.encounter_id
          ? providerNpiByEncounterId.get(service.encounter_id)
          : undefined
      }),
      matchType: 'unique',
      organizationId: service.organization_id,
      organizationName: service.organization_id
        ? organizationNamesById.get(service.organization_id)
        : undefined
    })
  }

  /**
   * Falls back to the parent claim document for service lines that are present
   * in claim details but missing from the denormalized claim_services view.
   */
  private async _getServiceFromClaim(
    claimId: string,
    serviceId: string,
    requestId?: string,
    userId?: string,
    organizationIds?: unknown
  ): Promise<ServiceDomain.ServiceGetResponse | null> {
    try {
      const claim = await this.environment.claimsV2Controller.getClaim(
        claimId,
        requestId,
        userId,
        organizationIds
      )

      const service =
        claim.services?.find(candidate => candidate.id === serviceId) ?? null

      if (!service) {
        return null
      }

      const organizationNamesById = await resolveOrganizationNameMap(
        this.environment,
        requestId,
        userId
      )

      return ServiceDomain.validators.ServiceGetResponseSchema.parse({
        matchType: 'unique',
        id: service.id,
        claimId: claim.id,
        claimDocumentId: claimId,
        encounterId: claim.encounter.id,
        description: service.procedure.description ?? '',
        procedureCode: service.procedure.value,
        procedureType: service.procedure.type,
        // Fallback path only: this service is absent from the denormalized
        // claim_services index (a data-consistency gap) and is reached via the
        // parent claim document, which does not carry a pre-aggregated per-service
        // denial_code_items field. Denial codes are an ingest/index concern (and
        // such a service isn't denial-code filterable anyway), so the detail
        // overview shows none here rather than re-deriving them at read time.
        denialCodeItems: undefined,
        daysUntilDue: undefined,
        billedAmount: service.payment.billed_amount ?? null,
        paidAmount: service.payment.paid_amount ?? null,
        deniedAmount: service.payment.denied_amount ?? null,
        allowedAmount: service.payment.allowed_amount ?? null,
        potentialAmount: service.payment.potential_amount ?? null,
        appealStatus: this._normalizeAppealStatus(
          claim.appeal_status ?? claim.status
        ),
        serviceStart: service.dates.start,
        serviceEnd: service.dates.end,
        lastUpdated: claim.source_modified_at ?? claim.updated_at,
        providerNpi: claim.provider?.npi,
        appealDeadline: claim.appeal_deadline,
        patientId: claim.patient.id,
        patientName: this._formatPatientName(claim.patient),
        payer: claim.payer,
        organizationId: claim.organization_id,
        organizationName: claim.organization_id
          ? organizationNamesById.get(claim.organization_id)
          : undefined
      })
    } catch (error) {
      if (error instanceof NotFoundError) {
        return null
      }

      throw error
    }
  }

  /**
   * Maps a service document to the lightweight summary shown on the
   * disambiguation screen, enriched with its organization display name.
   */
  private _mapServiceToMatchSummary(
    service: ClaimServiceWithComputedFields,
    organizationNamesById: Map<string, string>
  ): ServiceDomain.ServiceMatchSummary {
    const listItem = this.mapServiceToListItem(service, {})
    const organizationId = service.organization_id?.trim() ?? ''

    return {
      id: listItem.id,
      claimId: listItem.claimId,
      procedureCode: listItem.procedureCode,
      procedureType: listItem.procedureType,
      description: listItem.description,
      payer: listItem.payer,
      patientId: listItem.patientId,
      patientName: listItem.patientName,
      serviceStart: listItem.serviceStart,
      serviceEnd: listItem.serviceEnd,
      lastUpdated: listItem.lastUpdated,
      billedAmount: listItem.billedAmount,
      paidAmount: listItem.paidAmount,
      deniedAmount: listItem.deniedAmount,
      potentialAmount: listItem.potentialAmount,
      appealStatus: listItem.appealStatus,
      organizationId,
      organizationName: organizationNamesById.get(organizationId)
    }
  }

  /**
   * Maps a raw ES claim service document to the API list-item shape.
   */
  mapServiceToListItem(
    service: ClaimServiceWithComputedFields,
    computed: { claimDocumentId?: string; providerNpi?: string }
  ): ServiceDomain.ServiceListItem {
    const normalizedAppealStatus = this._normalizeAppealStatus(
      service.appeal_status ?? service.claim_status
    )

    return {
      id: service.id,
      claimId: service.claim_id,
      claimDocumentId: computed.claimDocumentId,
      encounterId: service.encounter_id,
      description: service.procedure.description ?? '',
      procedureCode: service.procedure.value,
      procedureType: service.procedure.type,
      // Denial codes are pre-aggregated at ingest (paid services suppressed,
      // '(unknown)' sentinel applied) and stored per service on the
      // claim_services document; the denial_code_items.code keyword subfield backs
      // filter/search/facet. Display reads the stored field directly — no
      // read-time aggregation — so the column and the filter are the same value.
      denialCodeItems:
        service.denial_code_items && service.denial_code_items.length > 0
          ? service.denial_code_items
          : undefined,
      // Days Until Due is now() − appeal_deadline, computed on the frontend from
      // appealDeadline (like claims/encounters), so the API leaves this derived
      // value unset and lets the grid compute it from the deadline below.
      daysUntilDue: undefined,
      billedAmount: service.payment.billed_amount ?? null,
      paidAmount: service.payment.paid_amount ?? null,
      deniedAmount: service.payment.denied_amount ?? null,
      allowedAmount: service.payment.allowed_amount ?? null,
      potentialAmount: service.payment.potential_amount ?? null,
      appealStatus: normalizedAppealStatus,
      serviceStart: service.dates.start,
      serviceEnd: service.dates.end,
      lastUpdated: service.source_modified_at ?? service.updated_at,
      // Resolved from the parent encounter (provider.npi) via a batched lookup —
      // display only. claim_services has no provider field, so the column's
      // filter is removed until the pipeline denormalizes it onto the index.
      providerNpi: computed.providerNpi,
      // Denormalized from the parent claim onto each service line at ingest
      // (claims.py _build_claim_service_doc); null until the claim carries one, so
      // coalesce to undefined → "—". The value also backs the Appeal Deadline
      // column's sort via the guarded appeal_deadline_sortable runtime field.
      appealDeadline: service.appeal_deadline ?? undefined,
      modifiers: service.modifiers,
      provisions: service.provisions,
      patientId: service.patient.id,
      // "Last, First Middle" name materialized on the index at ingest.
      patientName: service.patient_name_full ?? '',
      payer: service.payer,
      organizationId: service.organization_id
    }
  }

  /**
   * Batch-resolves each service's organization + business claim id to its parent
   * claim document's Elasticsearch `_id` via the claims index — the unique handle
   * the rest of the app keys claims off (`id: claim._id ?? claim.id`).
   *
   * Business claim ids can be reused across organizations, so both the query and
   * returned map use the composite identity. Lookups that don't resolve are
   * simply absent from the returned map.
   */
  private async _resolveClaimDocumentIds(
    lookups: ClaimDocumentLookup[],
    requestId?: string,
    userId?: string
  ): Promise<Map<string, string>> {
    const claimIdsByOrganizationId = new Map<string, Set<string>>()
    for (const { claimId, organizationId } of lookups) {
      const claimIds =
        claimIdsByOrganizationId.get(organizationId) ?? new Set<string>()
      claimIds.add(claimId)
      claimIdsByOrganizationId.set(organizationId, claimIds)
    }
    const lookupGroups = [...claimIdsByOrganizationId.entries()]
    const claimDocumentIdByLookupKey = new Map<string, string>()

    if (lookupGroups.length === 0) {
      return claimDocumentIdByLookupKey
    }

    const lookupCount = lookupGroups.reduce(
      (count, [, claimIds]) => count + claimIds.size,
      0
    )

    const results = await this.environment.dataService.searchRawDocuments(
      this.appConfigEntity.getEsIndex('claims'),
      {
        size: lookupCount,
        _source: ['id', 'organization_id'],
        query: {
          bool: {
            should: lookupGroups.map(([organizationId, claimIds]) => ({
              bool: {
                filter: [
                  { terms: { id: [...claimIds] } },
                  {
                    term: {
                      organization_id: { value: organizationId }
                    }
                  }
                ]
              }
            })),
            minimum_should_match: 1
          }
        }
      },
      requestId,
      userId
    )

    for (const hit of results.hits.hits) {
      const source = hit._source as {
        id?: string
        organization_id?: string
      }
      if (source.id && source.organization_id && hit._id) {
        const lookupKey = getClaimDocumentLookupKey({
          claimId: source.id,
          organizationId: source.organization_id
        })
        if (!claimDocumentIdByLookupKey.has(lookupKey)) {
          claimDocumentIdByLookupKey.set(lookupKey, hit._id)
        }
      }
    }

    return claimDocumentIdByLookupKey
  }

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
   * Batch-resolves encounter ids to their Provider NPI (`provider.npi` on the
   * claim_encounters index), for the services list/detail Provider NPI column.
   * claim_services doesn't carry the encounter's provider, so this single
   * batched lookup populates the displayed value. It is display only — ES
   * sort/filter can't reach a cross-document field, which is why the Provider
   * NPI filter is removed until the pipeline denormalizes it (AI-14346).
   * Encounter ids that don't resolve are simply absent from the returned map.
   */
  private async _resolveEncounterProviderNpis(
    encounterIds: string[],
    requestId?: string,
    userId?: string
  ): Promise<Map<string, string>> {
    const uniqueEncounterIds = [...new Set(encounterIds)]
    const providerNpiByEncounterId = new Map<string, string>()

    if (uniqueEncounterIds.length === 0) {
      return providerNpiByEncounterId
    }

    const results = await this.environment.dataService.searchRawDocuments(
      this.appConfigEntity.getEsIndex('claim_encounters'),
      {
        size: uniqueEncounterIds.length,
        _source: ['id', 'provider.npi'],
        query: { terms: { id: uniqueEncounterIds } }
      },
      requestId,
      userId
    )

    for (const hit of results.hits.hits) {
      const source = hit._source as {
        id?: string
        provider?: { npi?: string }
      }
      const npi = source.provider?.npi
      if (source.id && npi && !providerNpiByEncounterId.has(source.id)) {
        providerNpiByEncounterId.set(source.id, npi)
      }
    }

    return providerNpiByEncounterId
  }

  // Resolves the displayed Appeal Status, defaulting to 'created' when the source
  // is unrecognized. MUST mirror the appeal_status_computed runtime field in
  // ServiceFieldsMetadata (derived from claim_status), which applies the same
  // normalization in ES so the column's display, filter, sort, and search agree.
  private _normalizeAppealStatus(
    status: string
  ): ServiceDomain.ServiceAppealStatus {
    const normalized = status.trim().toLowerCase()
    const parsedStatus =
      ServiceDomain.validators.ServiceAppealStatusSchema.safeParse(normalized)

    return parsedStatus.success ? parsedStatus.data : 'created'
  }
}
