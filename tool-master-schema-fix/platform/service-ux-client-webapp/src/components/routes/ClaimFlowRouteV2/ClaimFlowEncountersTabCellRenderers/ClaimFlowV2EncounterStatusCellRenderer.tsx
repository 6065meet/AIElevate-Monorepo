import type { ICellRendererParams } from 'ag-grid-community'
import { ClaimFlowV2StatusTag } from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowV2CellRenderers/ClaimFlowV2StatusTag'
import { isClaimFlowV2Expired } from '@/src/components/routes/ClaimFlowRouteV2/claimFlowV2DaysUntilDue'
import {
  CLAIM_FLOW_V2_ENCOUNTER_STATUS_SCHEMA,
  getClaimFlowV2EncounterStatusLabel
} from '@/src/components/routes/ClaimFlowRouteV2/claimFlowV2EncounterStatus'
import type { ClaimFlowV2EncounterEntity } from '@/src/entities/ClaimFlowV2EncounterEntity'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { parseSchemaValue } from '@/src/utils/validation/zodHelpers'

export function ClaimFlowV2EncounterStatusCellRenderer(
  params: ICellRendererParams<ClaimFlowV2EncounterEntity>
) {
  const { t } = useTypedI18n()
  const status = parseSchemaValue(
    CLAIM_FLOW_V2_ENCOUNTER_STATUS_SCHEMA,
    params.value
  )

  if (!status) {
    return null
  }

  return (
    <div className="flex items-center h-full">
      <ClaimFlowV2StatusTag
        status={status}
        label={getClaimFlowV2EncounterStatusLabel(t, status)}
        dimmed={isClaimFlowV2Expired(params.data?.daysUntilDue)}
      />
    </div>
  )
}
