import { observer } from 'mobx-react-lite'
import type { EmailDigestDomain } from '@/library-common-resources/validators/domains/EmailDigest'
import {
  BasicTag,
  BasicTagGroup,
  type BasicTagSize
} from '@/service-design-system'
import { useStores } from '@/src/hooks/useStores'

interface EmailDigestStatusProps {
  status: EmailDigestDomain.EmailDigestSchedulerStatusEnum
  size?: BasicTagSize
  className?: string
}

const STATUS_VARIANT_MAP: Record<
  EmailDigestDomain.EmailDigestSchedulerStatusEnum,
  'green' | 'red' | 'light'
> = {
  active: 'green',
  inactive: 'light',
  error: 'red'
}

/**
 * EmailDigestStatus component renders an email digest scheduler status using BasicTagGroup and BasicTag
 * with color-coded variants based on the status type.
 */
export const EmailDigestStatus = observer(
  ({ status, size = 'micro', className }: EmailDigestStatusProps) => {
    const { rootStore } = useStores()
    const { t } = rootStore.i18nHelpers

    const label = t(`routes.emailDigest.status.${status}`)
    const variant = STATUS_VARIANT_MAP[status] || 'light'

    return (
      <BasicTagGroup
        items={[{ id: status }]}
        className={className}
        aria-label={label}
      >
        {item => (
          <BasicTag
            key={item.id}
            textValue={label}
            variant={variant}
            size={size}
            shape="pill"
          >
            {label}
          </BasicTag>
        )}
      </BasicTagGroup>
    )
  }
)
