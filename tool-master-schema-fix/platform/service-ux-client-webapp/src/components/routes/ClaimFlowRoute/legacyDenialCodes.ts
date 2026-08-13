import type { Schemas } from '@/library-common-resources/schemas'
import {
  isDefined,
  isNotEmptyString
} from '@/library-common-resources/utils/predicates'
import { isServiceDenied } from '@/library-common-resources/validators/domains/Common/entities/serviceStatus'

/**
 * Legacy v1-only helpers: preserve the ClaimFlow v1 detail-modal and overview
 * behaviour byte-for-byte after v2 moved to `denial_code_items`.
 *
 * `ClaimEntity` no longer aggregates raw CARC/RARC codes from `service.adjustments`
 * — every other surface in the app reads the ingest-computed
 * `denial_code_items` field. v1's per-service badges and its "Most Frequent
 * Denial Codes" panel keep their pre-refactor semantics via these helpers so
 * the still-default demo route doesn't regress. When v1 is retired this file
 * goes with it.
 */

/**
 * Per-adjustment flat CARC/RARC codes for a single service line. Matches the
 * pre-refactor `ClaimEntity.extractDenialCodes(service.adjustments)` exactly,
 * so the v1 accordion header renders the same badges it always has.
 */
export function extractLegacyServiceDenialCodes(
  adjustments: Schemas.Adjustment[] | undefined
): string[] {
  return (adjustments ?? [])
    .flatMap(adjustment => [adjustment.carc_code, adjustment.rarc_code])
    .filter((code): code is string => isDefined(code) && isNotEmptyString(code))
}

/**
 * Claim-level `code → count` frequency map used by the v1 overview's
 * "Most Frequent Denial Codes" panel. Matches the pre-refactor
 * `ClaimEntity.mostFrequentDenialCodes`: counts each occurrence of the flat
 * `carc_code`/`rarc_code` across denied services (denied_amount > 0) only,
 * ignoring adjustments' `carcs[]`/`rarcs[]` arrays. Ordering is left to the
 * caller (v1 uses `sortDenialCodeMap`).
 */
export function computeLegacyClaimDenialCodeCounts(
  services: Schemas.Service[] | undefined
): Record<string, number> {
  const counts: Record<string, number> = {}
  for (const service of services ?? []) {
    if (!isServiceDenied(service)) {
      continue
    }
    for (const code of extractLegacyServiceDenialCodes(service.adjustments)) {
      counts[code] = (counts[code] ?? 0) + 1
    }
  }
  return counts
}
