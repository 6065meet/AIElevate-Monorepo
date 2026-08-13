import { BasicTag, BasicTagGroup } from '@/service-design-system'
import {
  type ClaimFlowV2StatusValue,
  getClaimFlowV2StatusVariant
} from '@/src/components/routes/ClaimFlowRouteV2/claimFlowV2Status'

interface ClaimFlowV2StatusTagProps {
  status: ClaimFlowV2StatusValue
  label: string
  className?: string
  /**
   * Renders the pill as a neutral `outline` tag instead of its status colour —
   * for de-emphasised contexts such as an expired claim row.
   */
  dimmed?: boolean
}

export function ClaimFlowV2StatusTag({
  status,
  label,
  className,
  dimmed = false
}: ClaimFlowV2StatusTagProps) {
  return (
    <BasicTagGroup
      items={[
        {
          id: status,
          name: label,
          variant: dimmed ? 'outline' : getClaimFlowV2StatusVariant(status)
        }
      ]}
      className={className ? `pill-group ${className}` : 'pill-group'}
      aria-label={label}
    >
      {item => (
        <BasicTag
          key={item.id}
          textValue={item.name}
          variant={item.variant}
          size="micro"
          shape="pill"
        >
          {item.name}
        </BasicTag>
      )}
    </BasicTagGroup>
  )
}
