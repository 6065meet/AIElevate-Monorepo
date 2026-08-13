import { BasicTag, BasicTagGroup } from '@/service-design-system'
import {
  type ClaimFlowV2AppealStatus,
  createClaimFlowV2AppealStatusTagItem
} from '@/src/components/routes/ClaimFlowRouteV2/claimFlowV2AppealStatus'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

interface ClaimFlowV2AppealStatusTagListProps {
  appealStatuses: ClaimFlowV2AppealStatus[]
  className?: string
}

export function ClaimFlowV2AppealStatusTagList({
  appealStatuses,
  className
}: ClaimFlowV2AppealStatusTagListProps) {
  const { t } = useTypedI18n()

  if (appealStatuses.length === 0) {
    return null
  }

  const items = appealStatuses.map(appealStatus =>
    createClaimFlowV2AppealStatusTagItem(t, appealStatus)
  )

  return (
    <BasicTagGroup
      items={items}
      className={className ? `pill-group ${className}` : 'pill-group'}
      tagListClassName="flex flex-wrap gap-1"
      aria-label={items.map(item => item.name).join(', ')}
    >
      {currentItem => (
        <BasicTag
          key={currentItem.id}
          textValue={currentItem.name}
          variant={currentItem.variant}
          size="micro"
          shape="pill"
        >
          {currentItem.name}
        </BasicTag>
      )}
    </BasicTagGroup>
  )
}
