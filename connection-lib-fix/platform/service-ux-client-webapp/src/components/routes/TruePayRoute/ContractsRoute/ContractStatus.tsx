import {
  BasicTag,
  BasicTagGroup,
  type BasicTagSize
} from '@ailevate/design-system'
import { observer } from 'mobx-react-lite'
import type { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

interface ContractStatusProps {
  status: ContractDomain.ContractStatusEnum
  size?: BasicTagSize
  className?: string
}

const STATUS_VARIANT_MAP: Record<
  ContractDomain.ContractStatusEnum,
  'green' | 'yellow' | 'red' | 'light'
> = {
  active: 'green',
  draft: 'yellow',
  expired: 'red',
  inactive: 'light'
}

/**
 * ContractStatus component renders a contract status using BasicTagGroup and BasicTag
 * with color-coded variants based on the status type.
 */
export const ContractStatus = observer(
  ({ status, size = 'micro', className }: ContractStatusProps) => {
    const { t } = useTypedI18n()

    const statusLabels: Record<ContractDomain.ContractStatusEnum, string> = {
      active: t('routes.truePay.contracts.status.active'),
      draft: t('routes.truePay.contracts.status.draft'),
      expired: t('routes.truePay.contracts.status.expired'),
      inactive: t('routes.truePay.contracts.status.inactive')
    }

    const label = statusLabels[status]
    const variant = STATUS_VARIANT_MAP[status]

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
