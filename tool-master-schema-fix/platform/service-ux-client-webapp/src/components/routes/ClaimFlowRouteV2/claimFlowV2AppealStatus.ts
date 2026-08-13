import { ClaimsV2Domain } from '@/library-common-resources/validators/domains/ClaimsV2'
import type { BasicTagVariant } from '@/service-design-system'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import { parseSchemaValue } from '@/src/utils/validation/zodHelpers'
import { getClaimFlowV2StatusVariant } from './claimFlowV2Status'

const TRANS_BASE = 'routes.claimFlow.2.tabs.claims.appealStatus' as const

type TranslateFn = UseTypedI18n['t']

export type ClaimFlowV2AppealStatus = ClaimsV2Domain.ClaimsV2AppealStatus

export interface ClaimFlowV2AppealStatusTagItem {
  id: ClaimFlowV2AppealStatus
  name: string
  variant: BasicTagVariant
}

export const CLAIM_FLOW_V2_APPEAL_STATUS_SCHEMA =
  ClaimsV2Domain.validators.ClaimsV2AppealStatusSchema

export const CLAIM_FLOW_V2_APPEAL_STATUSES =
  CLAIM_FLOW_V2_APPEAL_STATUS_SCHEMA.options

export function getClaimFlowV2AppealStatusLabel(
  t: TranslateFn,
  appealStatus: ClaimFlowV2AppealStatus
): string {
  return t(`${TRANS_BASE}.${appealStatus}` as const)
}

export function getClaimFlowV2AppealStatusLabelFromValue(
  t: TranslateFn,
  value: unknown
): string {
  const appealStatus = parseSchemaValue(
    CLAIM_FLOW_V2_APPEAL_STATUS_SCHEMA,
    value
  )

  if (!appealStatus) {
    return ''
  }

  return getClaimFlowV2AppealStatusLabel(t, appealStatus)
}

export function getClaimFlowV2AppealStatusVariant(
  appealStatus: ClaimFlowV2AppealStatus
): BasicTagVariant {
  return getClaimFlowV2StatusVariant(appealStatus)
}

export function buildClaimFlowV2AppealStatusOptions(t: TranslateFn) {
  return CLAIM_FLOW_V2_APPEAL_STATUSES.map(appealStatus => ({
    value: appealStatus,
    label: getClaimFlowV2AppealStatusLabel(t, appealStatus)
  }))
}

export function createClaimFlowV2AppealStatusTagItem(
  t: TranslateFn,
  appealStatus: ClaimFlowV2AppealStatus,
  label?: string
): ClaimFlowV2AppealStatusTagItem {
  return {
    id: appealStatus,
    name: label ?? getClaimFlowV2AppealStatusLabel(t, appealStatus),
    variant: getClaimFlowV2AppealStatusVariant(appealStatus)
  }
}
