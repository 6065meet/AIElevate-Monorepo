import { observer } from 'mobx-react-lite'
import type { BasicTagSize } from '@/service-design-system'
import { BasicTag, BasicTagGroup } from '@/service-design-system'
import type { EmailDigestSchedulerEntity } from '@/src/entities/EmailDigestSchedulerEntity'
import { useStores } from '@/src/hooks/useStores'

interface EmailDigestFrequencyProps {
  entity: EmailDigestSchedulerEntity
  size?: BasicTagSize
  className?: string
}

/**
 * EmailDigestFrequency component renders an email digest scheduler frequency using BasicTagGroup and BasicTag
 * with no color coding (light variant) and tag shape.
 */
export const EmailDigestFrequency = observer(
  ({ entity, size = 'micro', className }: EmailDigestFrequencyProps) => {
    const { rootStore } = useStores()
    const { t } = rootStore.i18nHelpers

    const displayLabel = entity.formatFrequencyLabel(t)

    return (
      <BasicTagGroup
        items={[{ id: entity.frequency }]}
        className={className}
        aria-label={displayLabel}
      >
        {item => (
          <BasicTag
            key={item.id}
            textValue={displayLabel}
            variant="light"
            size={size}
            shape="tag"
          >
            {displayLabel}
          </BasicTag>
        )}
      </BasicTagGroup>
    )
  }
)
