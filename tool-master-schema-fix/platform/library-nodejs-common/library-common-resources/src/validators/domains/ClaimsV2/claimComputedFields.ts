import type { z } from 'zod'
import type { Schemas } from '../../../schemas'
import { ClaimsV2AppealStatusSchema } from './ClaimsV2List'

type ClaimsV2AppealStatus = z.infer<typeof ClaimsV2AppealStatusSchema>

/**
 * Single source of truth for the "summary"/computed claim fields shown across
 * Claim Flow v2.
 *
 * The claims *list* (API `ClaimsV2Service._mapClaimToListItem`) and the claim
 * *detail* page (web `ClaimEntity`) both derive the same display values —
 * appeal status, appeal deadline, contract id/name, denied- and total-service
 * counts, potential amount — from the same `claim` document. Keeping that
 * derivation here, instead of duplicating it on each side, prevents the list and
 * detail views from drifting out of agreement.
 *
 * Each helper accepts the minimal slice of the claim document it reads so both
 * the API (raw ES doc) and the web (parsed `ClaimDetail`) can call it.
 */

type ClaimAppealStatusFields = Pick<Schemas.Claim, 'appeal_status'>
type ClaimContractFields = Pick<Schemas.Claim, 'contract_id' | 'contract_name'>
type ClaimAppealDeadlineFields = Pick<Schemas.Claim, 'appeal_deadline'>
type ClaimServiceCountFields = Pick<
  Schemas.Claim,
  'denied_services_count' | 'services_count' | 'services'
>
type ClaimPotentialAmountFields = Pick<Schemas.Claim, 'service_totals'>

/**
 * Normalizes the displayed Appeal Status, defaulting to 'created' when the
 * source is absent/unrecognized. MUST mirror the `appeal_status_computed` ES
 * runtime field in ClaimsV2FieldsMetadata, which applies the same normalization
 * in ES so the column's display, filter, sort, and search all agree.
 */
export function resolveClaimAppealStatus(
  claim: ClaimAppealStatusFields
): ClaimsV2AppealStatus {
  const normalized = claim.appeal_status?.trim().toLowerCase() ?? 'created'
  const parsed = ClaimsV2AppealStatusSchema.safeParse(normalized)

  return parsed.success ? parsed.data : 'created'
}

/** Trimmed non-empty string, or undefined. */
function trimmedOrUndefined(value: string | undefined): string | undefined {
  if (typeof value !== 'string') {
    return undefined
  }

  const trimmed = value.trim()

  return trimmed.length > 0 ? trimmed : undefined
}

/**
 * Resolves the contract id from the pre-computed `contract_id` field. Undefined
 * when missing/empty so the UI can render the empty state.
 */
export function resolveClaimContractId(
  claim: ClaimContractFields
): string | undefined {
  return trimmedOrUndefined(claim.contract_id)
}

/**
 * Resolves the contract name from the pre-computed `contract_name` field.
 * Undefined when missing/empty.
 */
export function resolveClaimContractName(
  claim: ClaimContractFields
): string | undefined {
  return trimmedOrUndefined(claim.contract_name)
}

/**
 * Resolves the appeal deadline from the pre-computed `appeal_deadline` field.
 * Undefined when missing/empty.
 */
export function resolveClaimAppealDeadline(
  claim: ClaimAppealDeadlineFields
): string | undefined {
  return trimmedOrUndefined(claim.appeal_deadline)
}

/**
 * Resolves the denied service-line count from the pre-computed field, falling
 * back to counting services that carry a denied amount.
 */
export function resolveClaimDeniedServicesCount(
  claim: ClaimServiceCountFields
): number {
  if (typeof claim.denied_services_count === 'number') {
    return Math.max(0, Math.trunc(claim.denied_services_count))
  }

  const deniedServices = claim.services?.filter(
    service => (service.payment.denied_amount ?? 0) > 0
  )

  return deniedServices?.length ?? 0
}

/**
 * Resolves the total service-line count from the pre-computed field, falling
 * back to the length of the services array.
 */
export function resolveClaimServicesCount(
  claim: ClaimServiceCountFields
): number {
  if (typeof claim.services_count === 'number') {
    return Math.max(0, Math.trunc(claim.services_count))
  }

  return claim.services?.length ?? 0
}

/** Potential amount, stored under `service_totals.potential_amount`. */
export function resolveClaimPotentialAmount(
  claim: ClaimPotentialAmountFields
): number {
  return claim.service_totals?.potential_amount ?? 0
}
