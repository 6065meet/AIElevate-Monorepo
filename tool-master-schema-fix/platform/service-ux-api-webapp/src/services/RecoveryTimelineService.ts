import { z } from 'zod'
import { RecoveryTimelineDomain } from '@/library-common-resources/validators/domains/RecoveryTimeline'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'
import {
  buildOrganizationScopeFilters,
  buildOrgScopedNotFoundError
} from '@/src/lib/routes-helper-functions'

const MAX_SERVICES_PER_ENCOUNTER = 1000

// Minimal projection of a claim document used to map a business claim id to its
// Elasticsearch _id. `SearchResults.parseHits` injects both `id` (_source.id)
// and `_id` (the document id) onto every parsed hit.
const ClaimEsIdHitSchema = z.object({
  id: z.string(),
  _id: z.string()
})

/**
 * Handles data access and business logic for recovery timeline construction.
 */
export class RecoveryTimelineService extends BaseEnvironment {
  /**
   * Optional single-organization narrowing for by-id timeline reads, used after
   * the user disambiguates a business id that spans organizations (see the
   * `orgId` detail-page param). Distinct from the global org-picker scope.
   */
  private _orgIdFilter(orgId?: string): Record<string, unknown>[] {
    return orgId ? [{ term: { organization_id: orgId } }] : []
  }

  /**
   * Fetches a single claim service document by ID. Throws NotFoundError if missing.
   */
  async getService(
    serviceId: string,
    userContext: UserDomain.UserContext,
    organizationIds?: unknown,
    orgId?: string
  ): Promise<RecoveryTimelineDomain.ClaimServiceHit> {
    const scopeFilters = await buildOrganizationScopeFilters(
      this.environment,
      organizationIds
    )

    const results = await this.environment.dataService.searchDocuments(
      this.appConfigEntity.getEsIndex('claim_services'),
      {
        size: 1,
        query: {
          bool: {
            filter: [
              { term: { id: serviceId } },
              ...scopeFilters,
              ...this._orgIdFilter(orgId)
            ]
          }
        }
      },
      userContext.requestId,
      userContext.userId
    )

    const service = results.selectFirstParsedHit(
      RecoveryTimelineDomain.validators.ClaimServiceHitSchema
    )

    if (!service) {
      throw await buildOrgScopedNotFoundError(this.environment, {
        index: this.appConfigEntity.getEsIndex('claim_services'),
        unscopedMatch: { term: { id: serviceId } },
        message: `Service not found for serviceId=${serviceId}`,
        requestId: userContext.requestId,
        userId: userContext.userId
      })
    }

    return service
  }

  /**
   * Returns all claim service documents for the given encounter, sorted by service start date ascending.
   */
  async getServicesForEncounter(
    encounterId: string,
    userContext: UserDomain.UserContext,
    organizationIds?: unknown,
    orgId?: string
  ): Promise<RecoveryTimelineDomain.ClaimServiceHit[]> {
    const scopeFilters = await buildOrganizationScopeFilters(
      this.environment,
      organizationIds
    )

    const results = await this.environment.dataService.searchDocuments(
      this.appConfigEntity.getEsIndex('claim_services'),
      {
        size: MAX_SERVICES_PER_ENCOUNTER,
        query: {
          bool: {
            filter: [
              { term: { encounter_id: encounterId } },
              ...scopeFilters,
              ...this._orgIdFilter(orgId)
            ]
          }
        },
        sort: [{ 'dates.start': { order: 'asc' } }]
      },
      userContext.requestId,
      userContext.userId
    )

    return results.parseHits(
      RecoveryTimelineDomain.validators.ClaimServiceHitSchema
    )
  }

  /**
   * Resolves a map from business claim id (claim_services.claim_id) to the parent
   * claim document's Elasticsearch _id. That _id is the routing id required to
   * navigate to the claim details page; it differs from the business claim id.
   * Mirrors how ClaimsV2 maps `id: claim._id ?? claim.id`.
   */
  async resolveClaimEsIdMap(
    services: RecoveryTimelineDomain.ClaimServiceHit[],
    userContext: UserDomain.UserContext,
    organizationIds?: unknown,
    orgId?: string
  ): Promise<Map<string, string>> {
    const uniqueClaimIds = [...new Set(services.map(s => s.claim_id))]

    if (uniqueClaimIds.length === 0) return new Map()

    const scopeFilters = await buildOrganizationScopeFilters(
      this.environment,
      organizationIds
    )

    const results = await this.environment.dataService.searchDocuments(
      this.appConfigEntity.getEsIndex('claims'),
      {
        size: uniqueClaimIds.length,
        query: {
          bool: {
            filter: [
              { terms: { id: uniqueClaimIds } },
              ...scopeFilters,
              ...this._orgIdFilter(orgId)
            ]
          }
        }
      },
      userContext.requestId,
      userContext.userId
    )

    const map = new Map<string, string>()

    for (const hit of results.parseHits(ClaimEsIdHitSchema)) {
      map.set(hit.id, hit._id)
    }

    return map
  }

  /**
   * Builds the timeline response from a flat list of services.
   * claimEsIdMap maps each business claim id to the parent claim's Elasticsearch
   * _id (the routing id); see resolveClaimEsIdMap.
   * When filterToServiceId is provided, serviceLines, summary, and the claim
   * marker amounts (billed/denied/recovered) are scoped to that service; the
   * set of claim markers and the range always span the full encounter for
   * correct chart positioning.
   */
  buildTimeline(
    services: RecoveryTimelineDomain.ClaimServiceHit[],
    claimEsIdMap: Map<string, string>,
    filterToServiceId?: string
  ): RecoveryTimelineDomain.RecoveryTimelineResponse {
    // A timeline can contain hundreds of service lines. Keep the first hit for
    // each service id in linear time; the former filter/findIndex form scanned
    // the complete array once per hit and made this endpoint quadratic.
    const seenServiceIds = new Set<string>()
    const uniqueServices = services.filter(service => {
      if (seenServiceIds.has(service.id)) return false

      seenServiceIds.add(service.id)
      return true
    })

    if (uniqueServices.length === 0) return this._emptyTimeline()

    // Group services by claim, preserving ascending date order.
    const claimServiceMap = new Map<
      string,
      RecoveryTimelineDomain.ClaimServiceHit[]
    >()

    for (const service of uniqueServices) {
      const bucket = claimServiceMap.get(service.claim_id) ?? []
      bucket.push(service)
      claimServiceMap.set(service.claim_id, bucket)
    }

    // Representative date per claim: earliest service start in that claim.
    const claimDateMap = new Map<string, string>()

    for (const [claimId, claimServices] of claimServiceMap) {
      const earliest = claimServices.reduce(
        (min, s) =>
          new Date(s.dates.start).getTime() < new Date(min).getTime()
            ? s.dates.start
            : min,
        claimServices[0].dates.start
      )

      claimDateMap.set(claimId, this._toIsoDate(earliest))
    }

    // Sort claim IDs by representative date ascending.
    const sortedClaimIds = [...claimServiceMap.keys()].sort((a, b) =>
      (claimDateMap.get(a) ?? '').localeCompare(claimDateMap.get(b) ?? '')
    )

    const sortedClaimDates = sortedClaimIds.map(
      id => claimDateMap.get(id) ?? ''
    )

    // Build x-axis claim markers from the full encounter so positioning and
    // range stay consistent across the whole encounter. When filtering to a
    // single service, the marker amounts are scoped to that service's
    // contribution so the tooltip matches the service line being viewed;
    // claims that don't contain the filtered service report zero amounts.
    const claims: RecoveryTimelineDomain.RecoveryTimelineClaim[] =
      sortedClaimIds.map(claimId => {
        const claimServices = claimServiceMap.get(claimId) ?? []
        const amountServices = filterToServiceId
          ? claimServices.filter(s => s.id === filterToServiceId)
          : claimServices

        const billedAmount = amountServices.reduce(
          (sum, s) => sum + (s.payment.billed_amount ?? 0),
          0
        )

        const deniedAmount = amountServices.reduce(
          (sum, s) => sum + (s.payment.denied_amount ?? 0),
          0
        )

        const recoveredAmount = amountServices.reduce(
          (sum, s) => sum + (s.payment.paid_amount ?? 0),
          0
        )

        return {
          // Routing id: the claim's ES _id, used to link to the details page.
          // Falls back to the business id if the claim doc can't be resolved.
          id: claimEsIdMap.get(claimId) ?? claimId,
          // Display id: the business claim id (the claim_services.claim_id).
          claimId,
          date: claimDateMap.get(claimId) ?? '',
          billedAmount,
          deniedAmount,
          recoveredAmount
        }
      })

    // Scope service lines to the requested service when filtering.
    const targetServices = filterToServiceId
      ? uniqueServices.filter(s => s.id === filterToServiceId)
      : uniqueServices

    // Build step-function points: 0 before a claim's date, paid_amount at and after it.
    const serviceLines: RecoveryTimelineDomain.RecoveryTimelineServiceLine[] =
      targetServices.map(service => {
        const ownClaimDate = claimDateMap.get(service.claim_id) ?? ''
        const paidAmount = service.payment.paid_amount ?? 0

        const points: RecoveryTimelineDomain.RecoveryTimelinePoint[] =
          sortedClaimDates.map(date => ({
            date,
            recoveredAmount: date >= ownClaimDate ? paidAmount : 0
          }))

        const label = service.procedure.value
          ? `${service.procedure.type}-${service.procedure.value}`
          : service.id

        return { id: service.id, label, claimId: service.claim_id, points }
      })

    // Summary totals are scoped to targetServices.
    const allowedAmount = targetServices.reduce(
      (sum, s) => sum + (s.payment.allowed_amount ?? 0),
      0
    )

    const recoveredAmount = targetServices.reduce(
      (sum, s) => sum + (s.payment.paid_amount ?? 0),
      0
    )

    const recoveryRate = allowedAmount > 0 ? recoveredAmount / allowedAmount : 0

    // Range always covers the full encounter regardless of the service filter.
    const rangeFrom = this._toIsoDate(
      uniqueServices.reduce(
        (min, s) =>
          new Date(s.dates.start).getTime() < new Date(min).getTime()
            ? s.dates.start
            : min,
        uniqueServices[0].dates.start
      )
    )

    const rangeTo = this._toIsoDate(
      uniqueServices.reduce(
        (max, s) =>
          new Date(s.dates.end).getTime() > new Date(max).getTime()
            ? s.dates.end
            : max,
        uniqueServices[0].dates.end
      )
    )

    return {
      currency: 'USD',
      range: {
        from: rangeFrom,
        to: rangeTo,
        granularity: this._resolveGranularity(rangeFrom, rangeTo)
      },
      summary: { allowedAmount, recoveredAmount, recoveryRate },
      claims,
      serviceLines
    }
  }

  /**
   * Returns a zeroed-out timeline response used when no services are found.
   */
  private _emptyTimeline(): RecoveryTimelineDomain.RecoveryTimelineResponse {
    const today = this._toIsoDate(new Date().toISOString())

    return {
      currency: 'USD',
      range: { from: today, to: today, granularity: 'day' },
      summary: { allowedAmount: 0, recoveredAmount: 0, recoveryRate: 0 },
      claims: [],
      serviceLines: []
    }
  }

  /**
   * Truncates an ISO datetime string to a YYYY-MM-DD date string.
   */
  private _toIsoDate(dateTimeStr: string): string {
    return dateTimeStr.slice(0, 10)
  }

  /**
   * Picks the chart granularity based on range length: day (≤90d), week (≤365d), month (>365d).
   */
  private _resolveGranularity(
    from: string,
    to: string
  ): RecoveryTimelineDomain.RecoveryTimelineGranularity {
    // Parse as UTC to avoid DST-skewed diffs on date-only YYYY-MM-DD strings.
    const fromMs = new Date(`${from}T00:00:00Z`).getTime()
    const toMs = new Date(`${to}T00:00:00Z`).getTime()
    const daysDiff = (toMs - fromMs) / (1000 * 60 * 60 * 24)

    if (daysDiff <= 90) return 'day'
    if (daysDiff <= 365) return 'week'

    return 'month'
  }
}
