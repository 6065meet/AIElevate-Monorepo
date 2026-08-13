import { parseDate } from '@internationalized/date'
import { buildListParamsDateRangeValues } from '@/library-common-resources/validators/domains/Common/entities/listParams'
import {
  UNKNOWN_DENIAL_CODE,
  UNKNOWN_DENIAL_CODE_FILTER_VALUE
} from '@/src/components/routes/ClaimFlowRoute/constants'
import {
  CLAIM_FLOW_VERSION_FLAG_KEY,
  CLAIM_FLOW_VERSION_ROUTE_TARGETS,
  type ClaimFlowVersion,
  type ClaimFlowVersionFlagValue,
  resolveClaimFlowRouteVersions
} from '@/src/utils/claimFlowVersioning'

/**
 * Minimal interface for store-like objects that can supply the claim flow version flag value.
 * Only `getFeatureFlagValue` is required; the legacy `isFeatureFlagEnabled` path has been removed.
 */
export interface FeatureFlagReader {
  getFeatureFlagValue: (
    key: typeof CLAIM_FLOW_VERSION_FLAG_KEY
  ) => ClaimFlowVersionFlagValue | undefined
}

export interface ClaimFlowDashboardDrilldownOptions {
  denialCode?: string
  payer?: string
  startDate?: string
  endDate?: string
}

export interface ClaimFlowEntrySearch {
  claimIds?: string[]
  denialCodes?: string[]
  payers?: string[]
  lastUpdatedFrom?: string
  lastUpdatedTo?: string
  fromReport?: boolean
}

/**
 * Resolves the default Claim Flow version from the versioned feature flag payload.
 */
function resolveClaimFlowDefaultVersion(
  featureFlagReader?: FeatureFlagReader
): ClaimFlowVersion | undefined {
  if (!featureFlagReader) {
    return undefined
  }

  const resolved = resolveClaimFlowRouteVersions(
    featureFlagReader.getFeatureFlagValue(CLAIM_FLOW_VERSION_FLAG_KEY),
    CLAIM_FLOW_VERSION_ROUTE_TARGETS
  )

  return resolved.defaultVersion?.version
}

/**
 * Returns whether Claim Flow version 1 is the active default version.
 */
export function isClaimFlowV1Enabled(featureFlagReader: FeatureFlagReader) {
  return resolveClaimFlowDefaultVersion(featureFlagReader) === 1
}

/**
 * Returns whether Claim Flow version 2 is the active default version.
 */
export function isClaimFlowV2Enabled(featureFlagReader: FeatureFlagReader) {
  return resolveClaimFlowDefaultVersion(featureFlagReader) === 2
}

/**
 * Returns a location pointing to the claim-flow entry.
 * The version is selected by the router's beforeLoad guard at /claim-flow/.
 * Callers do not need to know which version is active.
 */
export function getClaimFlowEntryLocation() {
  return { to: '/claim-flow' } as const
}

/**
 * Returns a version-aware Claim Flow entry location with normalized search params.
 */
export function getClaimFlowEntryLocationWithSearch(
  search: ClaimFlowEntrySearch,
  featureFlagReader?: FeatureFlagReader
) {
  if (featureFlagReader && isClaimFlowV2Enabled(featureFlagReader)) {
    return {
      to: '/claim-flow/2/claims',
      search: normalizeClaimFlowEntrySearch(search, featureFlagReader)
    } as const
  }

  return {
    ...getClaimFlowEntryLocation(),
    search: normalizeClaimFlowEntrySearch(search, featureFlagReader)
  } as const
}

/**
 * Returns a version-aware claim-flow entry location for dashboard drilldowns.
 *
 * Both Claim Flow versions consume denial-code and payer filters.
 * V2 requires date ranges to be normalized to the claims grid URL contract.
 */
export function getClaimFlowDashboardDrilldownLocation(
  options: ClaimFlowDashboardDrilldownOptions,
  featureFlagReader?: FeatureFlagReader
) {
  const { denialCode, payer, startDate, endDate } = options

  return getClaimFlowEntryLocationWithSearch(
    {
      ...(denialCode !== undefined && { denialCodes: [denialCode] }),
      ...(payer && { payers: [payer] }),
      ...(startDate && { lastUpdatedFrom: startDate }),
      ...(endDate && { lastUpdatedTo: endDate })
    },
    featureFlagReader
  )
}

/**
 * Returns a version-aware location for the high_confidence_claims welcome widget drilldown.
 *
 * V2 routes to the Claims tab with highConfidence=true, which ClaimFlowClaimsTab
 * syncs to ClaimFlowClaimsV2Store.setHighConfidence so the backend applies the
 * nested services.recommendation.confidence_score >= 0.8 filter — the same
 * threshold used by the KPI count.
 * V1 has no equivalent filter, so it falls back to the unfiltered claims entry.
 */
export function getClaimFlowHighConfidenceClaimsLocation(
  featureFlagReader?: FeatureFlagReader
) {
  if (featureFlagReader && isClaimFlowV2Enabled(featureFlagReader)) {
    return {
      to: '/claim-flow/2/claims' as const,
      search: { highConfidence: true }
    }
  }

  return getClaimFlowEntryLocation()
}

/**
 * Returns a version-aware location for the services_denial welcome widget drilldown.
 *
 * V2 routes to the Services tab pre-filtered by the CARC denial code.
 * V1 has no services tab, so it falls back to the claims entry filtered by denial code.
 */
export function getClaimFlowServicesDenialDrilldownLocation(
  carcCode: string,
  featureFlagReader?: FeatureFlagReader
) {
  if (featureFlagReader && isClaimFlowV2Enabled(featureFlagReader)) {
    return {
      to: '/claim-flow/2/services' as const,
      search: { denialCodes: [carcCode] }
    }
  }

  return {
    to: '/claim-flow' as const,
    search: { denialCodes: [carcCode] }
  }
}

/**
 * Returns a version-aware claims-grid location pre-filtered to the given claim ids and
 * sorted by potential revenue (descending). Used by the Top Claims drill-in to open the
 * claims grid for a specific set of claims in the same order shown in the Top Claims table.
 */
export function getClaimFlowClaimsByIdsLocation(
  claimIds: string[],
  featureFlagReader: FeatureFlagReader
) {
  const search = {
    claimIds,
    sort: 'potentialAmount',
    sortOrder: 'desc'
  } as const

  if (isClaimFlowV2Enabled(featureFlagReader)) {
    return { to: '/claim-flow/2/claims', search } as const
  }

  return { to: '/claim-flow/1', search } as const
}

/**
 * Returns the version-specific claim detail route for the given claim id.
 */
export function getClaimDetailLocation(claimId: string, isV2Enabled: boolean) {
  if (isV2Enabled) {
    return {
      to: '/claim-flow/2/claims/$claimId/details',
      params: { claimId }
    } as const
  }

  return {
    to: '/claim-flow/1/$id',
    params: { id: claimId }
  } as const
}

/**
 * Returns the claim detail route selected from the active Claim Flow version flag.
 */
export function getClaimDetailLocationByFlags(
  claimId: string,
  featureFlagReader: FeatureFlagReader
) {
  return getClaimDetailLocation(
    claimId,
    resolveClaimFlowDefaultVersion(featureFlagReader) === 2
  )
}

/**
 * Builds the V2 claims-grid date-range values from inclusive ISO date strings.
 */
function buildClaimFlowV2DateRangeValues(
  startDate?: string,
  endDate?: string
): readonly [string, string] | undefined {
  if (!startDate || !endDate) {
    return undefined
  }

  try {
    const parsedStartDate = parseDate(startDate)
    const parsedEndDate = parseDate(endDate)

    return buildListParamsDateRangeValues({
      startDate: parsedStartDate,
      endDate: parsedEndDate,
      toExclusiveEndDate: value => value.add({ days: 1 })
    })
  } catch {
    return undefined
  }
}

/**
 * Normalizes shared Claim Flow entry search params to the active version's URL contract.
 */
function normalizeClaimFlowEntrySearch(
  search: ClaimFlowEntrySearch,
  featureFlagReader?: FeatureFlagReader
) {
  if (!featureFlagReader || !isClaimFlowV2Enabled(featureFlagReader)) {
    return search
  }

  const v2DateRange = buildClaimFlowV2DateRangeValues(
    search.lastUpdatedFrom,
    search.lastUpdatedTo
  )

  // V2 filter expressions require a non-empty value: the generic
  // buildListParamsQuery produces `field:eq:` for "" which the backend rejects
  // with a 400. New navigations always arrive with the backend's own
  // "(unknown)" sentinel, but stale bookmarks or shared links may still carry
  // the V1 empty-string sentinel — normalise it here so both cases work.
  const v2DenialCodes = search.denialCodes?.map(code =>
    code === UNKNOWN_DENIAL_CODE_FILTER_VALUE ? UNKNOWN_DENIAL_CODE : code
  )

  return {
    ...(search.claimIds && { claimIds: search.claimIds }),
    ...(v2DenialCodes && { denialCodes: v2DenialCodes }),
    // V2 filters payers by name; persist to the explicit `payerNames` URL param.
    ...(search.payers && { payerNames: search.payers }),
    ...(v2DateRange && { lastUpdatedDates: v2DateRange }),
    ...(search.fromReport !== undefined && { fromReport: search.fromReport })
  }
}
