import { observer } from 'mobx-react-lite'
import type { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import {
  BasicTag,
  BasicTagGroup,
  type BasicTagSize,
  LoadingSpinner
} from '@/service-design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

interface ContractStatusProps {
  status: ContractDomain.ContractStatusEnum
  size?: BasicTagSize
  className?: string
}

export const STATUS_VARIANT_MAP: Record<
  ContractDomain.ContractStatusEnum,
  'green' | 'yellow' | 'red' | 'light'
> = {
  created: 'light',
  uploading: 'yellow',
  'uploading-error': 'red',
  processing: 'yellow',
  'processing-error': 'red',
  draft: 'yellow',
  expired: 'red',
  active: 'green',
  inactive: 'light'
}

/**
 * ContractStatus component renders a contract status using BasicTagGroup and BasicTag
 * with color-coded variants based on the status type.
 */
export const ContractStatus = observer(
  ({ status, size = 'micro', className }: ContractStatusProps) => {
    const { t } = useTypedI18n()

    const label = t(`routes.truePay.contracts.status.${status}`)
    const variant = STATUS_VARIANT_MAP[status]
    const isLoading = status === 'processing' || status === 'uploading'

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
            <span className="flex items-center gap-1.5 ">
              {label}
              {isLoading && <LoadingSpinner className="relative -top-1" />}
            </span>
          </BasicTag>
        )}
      </BasicTagGroup>
    )
  }
)
