import { ServiceDomain } from '@/library-common-resources/validators/domains/Service'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import { parseSchemaValue } from '@/src/utils/validation/zodHelpers'

const TRANS_BASE = 'routes.claimFlow.2.tabs.services.appealStatus' as const

export const CLAIM_FLOW_V2_SERVICE_APPEAL_STATUS_FILTER_TRANS_BASE =
  'routes.claimFlow.2.tabs.services.filters.appealStatus' as const

type TranslateFn = UseTypedI18n['t']

export type ClaimFlowV2ServiceAppealStatus = ServiceDomain.ServiceAppealStatus

// A service belongs to one claim, so its appeal statuses are the claim's enum
// (created/submitted/approved/denied) — not the encounter's, which also carries
// 'mixed' for conflicting claims under an encounter. Sourced from the Service
// domain (which derives from the claim entity) so the filter dropdown only
// offers statuses this view can actually have.
export const CLAIM_FLOW_V2_SERVICE_APPEAL_STATUS_SCHEMA =
  ServiceDomain.validators.ServiceAppealStatusSchema

export const CLAIM_FLOW_V2_SERVICE_APPEAL_STATUSES =
  CLAIM_FLOW_V2_SERVICE_APPEAL_STATUS_SCHEMA.options

export function getClaimFlowV2ServiceAppealStatusLabel(
  t: TranslateFn,
  appealStatus: ClaimFlowV2ServiceAppealStatus
): string {
  return t(`${TRANS_BASE}.${appealStatus}` as const)
}

export function getClaimFlowV2ServiceAppealStatusLabelFromValue(
  t: TranslateFn,
  value: unknown
): string {
  const appealStatus = parseSchemaValue(
    CLAIM_FLOW_V2_SERVICE_APPEAL_STATUS_SCHEMA,
    value
  )

  if (!appealStatus) {
    return ''
  }

  return getClaimFlowV2ServiceAppealStatusLabel(t, appealStatus)
}

export function buildClaimFlowV2ServiceAppealStatusOptions(t: TranslateFn) {
  return CLAIM_FLOW_V2_SERVICE_APPEAL_STATUSES.map(appealStatus => ({
    value: appealStatus,
    label: getClaimFlowV2ServiceAppealStatusLabel(t, appealStatus)
  }))
}
