import { observer } from 'mobx-react-lite'
import type { EmailDigestDomain } from '@/library-common-resources/validators/domains/EmailDigest'
import {
  BasicTag,
  BasicTagGroup,
  type BasicTagSize
} from '@/service-design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

interface EmailDigestFrequencyProps {
  frequency: EmailDigestDomain.EmailDigestSchedulerFrequencyEnum
  size?: BasicTagSize
  className?: string
}

/**
 * EmailDigestFrequency component renders an email digest scheduler frequency using BasicTagGroup and BasicTag
 * with no color coding (light variant) and tag shape.
 */
export const EmailDigestFrequency = observer(
  ({ frequency, size = 'micro', className }: EmailDigestFrequencyProps) => {
    const { t } = useTypedI18n()

    const label = t(`routes.emailDigest.frequency.${frequency}`)

    return (
      <BasicTagGroup
        items={[{ id: frequency }]}
        className={className}
        aria-label={label}
      >
        {item => (
          <BasicTag
            key={item.id}
            textValue={label}
            variant="light"
            size={size}
            shape="tag"
          >
            {label}
          </BasicTag>
        )}
      </BasicTagGroup>
    )
  }
)
