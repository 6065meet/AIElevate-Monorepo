import { ClaimFlowV2StatusTag } from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowV2CellRenderers/ClaimFlowV2StatusTag'
import {
  type ClaimFlowV2AppealStatus,
  createClaimFlowV2AppealStatusTagItem
} from '@/src/components/routes/ClaimFlowRouteV2/claimFlowV2AppealStatus'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

interface ClaimFlowV2AppealStatusTagProps {
  appealStatus: ClaimFlowV2AppealStatus
  label?: string
  className?: string
  /** De-emphasise the pill (neutral tone) — e.g. on an expired claim row. */
  dimmed?: boolean
}

export function ClaimFlowV2AppealStatusTag({
  appealStatus,
  label,
  className,
  dimmed
}: ClaimFlowV2AppealStatusTagProps) {
  const { t } = useTypedI18n()
  const item = createClaimFlowV2AppealStatusTagItem(t, appealStatus, label)

  return (
    <ClaimFlowV2StatusTag
      status={appealStatus}
      label={item.name}
      className={className}
      dimmed={dimmed}
    />
  )
}
