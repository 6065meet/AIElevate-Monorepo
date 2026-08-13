/**
 * Claim service-line payment-status predicates — the single source of truth for
 * "is this service denied / paid / adjusted", shared across the API and the
 * frontend (CFv1 ClaimDetailsServices, CFv2 stores, ClaimEntity). These are
 * general service-status utilities, independent of denial codes.
 */

/**
 * Minimal structural type representing the payment portion of a service line.
 * Compatible with both `Schemas.Service` (frontend) and `Schemas.ClaimServices`
 * (API). Kept narrow so the predicates below work with raw ES documents too.
 */
export interface ServicePaymentShape {
  payment?: {
    denied_amount?: number | null
    paid_amount?: number | null
  } | null
}

/**
 * A service is considered denied when it carries a denied_amount > 0.
 * Mirrors the rule used by CFv1 ClaimDetailsServices and the CFv2 stores.
 */
export function isServiceDenied(svc: ServicePaymentShape): boolean {
  return (svc?.payment?.denied_amount ?? 0) > 0
}

/**
 * A service is considered paid (approved) when it has no denial amount and
 * carries a positive paid_amount. Denial codes and recommendations are
 * suppressed for paid services everywhere they are surfaced in the UI and API.
 */
export function isServicePaid(svc: ServicePaymentShape): boolean {
  return !isServiceDenied(svc) && (svc?.payment?.paid_amount ?? 0) > 0
}
