import { observer } from 'mobx-react-lite'
import type { PayerEntity } from '@/src/entities/PayerEntity'
import { useDebugLog } from '@/src/hooks/useDebugLog'
import { useStores } from '@/src/hooks/useStores'
import { cn } from '@/src/libs/utils'
import { ContractPayerIcon } from './ContractPayerIcon'

interface ContractPayerNameAndIconProps {
  payer?: PayerEntity
  payerId?: string
  className?: string
  'data-testid'?: string
  'data-testid-key'?: string
}

export const ContractPayerNameAndIcon = observer(
  ({
    payer,
    payerId,
    className,
    'data-testid': dataTestId,
    'data-testid-key': dataTestIdKey
  }: ContractPayerNameAndIconProps) => {
    const { payersStore } = useStores()
    const { warn } = useDebugLog()

    // Warn if neither payer nor payerId is provided
    if (!payer && !payerId) {
      warn(
        'ContractPayerNameAndIcon: Neither payer nor payerId prop was provided'
      )
    }

    // If payer is provided directly, use it
    // Otherwise, look up payer by ID from the store
    const resolvedPayer =
      payer || (payerId ? payersStore.getPayerById(payerId) : undefined)

    return (
      <div
        className={cn('flex items-center gap-2', className)}
        data-testid={dataTestId}
        data-testid-key={dataTestIdKey}
      >
        <span className="flex-shrink-0">
          <ContractPayerIcon
            parentPayer={resolvedPayer?.parentPayer}
            payerName={resolvedPayer?.name}
          />
        </span>
        {resolvedPayer ? (
          <span className="flex-1 truncate">{resolvedPayer.name}</span>
        ) : (
          <span className="flex-1 truncate text-muted-foreground">
            {payersStore.t('common.unknownPayerName')}
          </span>
        )}
      </div>
    )
  }
)
