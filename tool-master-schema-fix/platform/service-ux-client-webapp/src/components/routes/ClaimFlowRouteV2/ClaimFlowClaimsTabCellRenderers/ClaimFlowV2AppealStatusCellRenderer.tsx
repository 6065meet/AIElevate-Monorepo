import type { ICellRendererParams } from 'ag-grid-community'
import { CLAIM_FLOW_V2_APPEAL_STATUS_SCHEMA } from '@/src/components/routes/ClaimFlowRouteV2/claimFlowV2AppealStatus'
import { isClaimFlowV2Expired } from '@/src/components/routes/ClaimFlowRouteV2/claimFlowV2DaysUntilDue'
import type { ClaimFlowV2ClaimEntity } from '@/src/entities/ClaimFlowV2ClaimEntity'
import { parseSchemaValue } from '@/src/utils/validation/zodHelpers'
import { ClaimFlowV2AppealStatusTag } from './ClaimFlowV2AppealStatusTag'

export function ClaimFlowV2AppealStatusCellRenderer(
  params: ICellRendererParams<ClaimFlowV2ClaimEntity>
) {
  const appealStatus = parseSchemaValue(
    CLAIM_FLOW_V2_APPEAL_STATUS_SCHEMA,
    params.value
  )

  if (!appealStatus) {
    return null
  }

  return (
    <div className="flex items-center h-full">
      <ClaimFlowV2AppealStatusTag
        appealStatus={appealStatus}
        dimmed={isClaimFlowV2Expired(params.data?.daysUntilDue)}
      />
    </div>
  )
}
