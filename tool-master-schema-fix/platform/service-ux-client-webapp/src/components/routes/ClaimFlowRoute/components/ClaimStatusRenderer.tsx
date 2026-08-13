import { observer } from 'mobx-react-lite'
import type { ClaimDomain } from '@/library-common-resources/validators/domains/Claim'
import {
  BasicTag,
  BasicTagGroup,
  type BasicTagVariant
} from '@/service-design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

interface ClaimStatusRendererProps {
  claimStatus: ClaimDomain.ClaimStatus
  className?: string
}

export const ClaimStatusRenderer = observer(
  ({ claimStatus, className }: ClaimStatusRendererProps) => {
    const { t } = useTypedI18n()
    const claimStatusLabel = t(`routes.claimFlow.1.claimStatus.${claimStatus}`)

    let variant: BasicTagVariant = 'disabled'
    if (claimStatus === 'in_progress') variant = 'yellow'
    else if (claimStatus === 'complete') variant = 'green'
    else if (claimStatus === 'unsolvable') variant = 'destructive'

    const tagItem = {
      id: claimStatus,
      name: claimStatusLabel,
      variant
    }

    return (
      <BasicTagGroup
        items={[tagItem]}
        className={`pill-group ${className || ''}`}
        aria-label={tagItem.name}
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
)
