import type { ICellRendererParams } from 'ag-grid-community'
import { ClaimFlowV2StatusTag } from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowV2CellRenderers/ClaimFlowV2StatusTag'
import { isClaimFlowV2Expired } from '@/src/components/routes/ClaimFlowRouteV2/claimFlowV2DaysUntilDue'
import {
  CLAIM_FLOW_V2_SERVICE_APPEAL_STATUS_SCHEMA,
  getClaimFlowV2ServiceAppealStatusLabel
} from '@/src/components/routes/ClaimFlowRouteV2/claimFlowV2ServiceAppealStatus'
import type { ClaimFlowV2ServiceEntity } from '@/src/entities/ClaimFlowV2ServiceEntity'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { parseSchemaValue } from '@/src/utils/validation/zodHelpers'

export function ClaimFlowV2ServiceAppealStatusCellRenderer(
  params: ICellRendererParams<ClaimFlowV2ServiceEntity>
) {
  const { t } = useTypedI18n()
  const appealStatus = parseSchemaValue(
    CLAIM_FLOW_V2_SERVICE_APPEAL_STATUS_SCHEMA,
    params.value
  )

  if (!appealStatus) {
    return null
  }

  return (
    <div className="flex items-center h-full">
      <ClaimFlowV2StatusTag
        status={appealStatus}
        label={getClaimFlowV2ServiceAppealStatusLabel(t, appealStatus)}
        dimmed={isClaimFlowV2Expired(params.data?.daysUntilDue)}
      />
    </div>
  )
}
