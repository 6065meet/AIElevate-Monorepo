import { EncounterDomain } from '@/library-common-resources/validators/domains/Encounter'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import { parseSchemaValue } from '@/src/utils/validation/zodHelpers'

const TRANS_BASE = 'routes.claimFlow.2.tabs.encounters.status' as const
export const CLAIM_FLOW_V2_ENCOUNTER_STATUS_FILTER_TRANSLATION_BASE_PATH =
  'routes.claimFlow.2.filters.encounterStatus' as const

type TranslateFn = UseTypedI18n['t']

export type ClaimFlowV2EncounterStatus = EncounterDomain.EncounterStatus

export const CLAIM_FLOW_V2_ENCOUNTER_STATUS_SCHEMA =
  EncounterDomain.validators.EncounterStatusSchema

export const CLAIM_FLOW_V2_ENCOUNTER_STATUSES =
  CLAIM_FLOW_V2_ENCOUNTER_STATUS_SCHEMA.options

export function getClaimFlowV2EncounterStatusLabel(
  t: TranslateFn,
  status: ClaimFlowV2EncounterStatus
): string {
  return t(`${TRANS_BASE}.${status}` as const)
}

export function getClaimFlowV2EncounterStatusLabelFromValue(
  t: TranslateFn,
  value: unknown
): string {
  const status = parseSchemaValue(CLAIM_FLOW_V2_ENCOUNTER_STATUS_SCHEMA, value)

  if (!status) {
    return ''
  }

  return getClaimFlowV2EncounterStatusLabel(t, status)
}

export function buildClaimFlowV2EncounterStatusOptions(t: TranslateFn) {
  return CLAIM_FLOW_V2_ENCOUNTER_STATUSES.map(status => ({
    value: status,
    label: t(
      `${CLAIM_FLOW_V2_ENCOUNTER_STATUS_FILTER_TRANSLATION_BASE_PATH}.values.${status}` as const
    )
  }))
}
