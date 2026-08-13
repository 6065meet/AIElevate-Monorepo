import type { ICellRendererParams } from 'ag-grid-community'
import {
  type ClaimFlowV2DaysUntilDueRow,
  isClaimFlowV2Expired
} from '@/src/components/routes/ClaimFlowRouteV2/claimFlowV2DaysUntilDue'
import { PotentialRevenueValue } from '@/src/components/ui/PotentialRevenueValue'
import { isNumber } from '@/src/utils/typeGuards'

export function ClaimFlowV2PotentialAmountCellRenderer(
  params: ICellRendererParams<ClaimFlowV2DaysUntilDueRow>
) {
  const value = params.value
  return (
    <PotentialRevenueValue
      value={isNumber(value) ? value : null}
      testIdKey={params.node.id}
      // Expired rows are de-emphasised: the amount reads in the neutral tone
      // rather than green (see getClaimFlowV2ExpiredRowClass for the rest of the
      // row). The revenue colours itself, so it can't inherit the row's dimming.
      dimmed={isClaimFlowV2Expired(params.data?.daysUntilDue)}
    />
  )
}
