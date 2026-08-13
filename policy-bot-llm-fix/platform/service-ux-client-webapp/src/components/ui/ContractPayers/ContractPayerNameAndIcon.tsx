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
}

export const ContractPayerNameAndIcon = observer(
  ({ payer, payerId, className }: ContractPayerNameAndIconProps) => {
    const { contractPayersStore } = useStores()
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
      payer ||
      (payerId
        ? contractPayersStore.payers.find(p => p.id === payerId)
        : undefined)

    // Fallback display if no payer found
    if (!resolvedPayer) {
      return (
        <div className={cn('flex items-center gap-2', className)}>
          <span className="flex-1 truncate text-muted-foreground">
            {payerId || '--'}
          </span>
        </div>
      )
    }

    return (
      <div className={cn('flex items-center gap-2', className)}>
        <span className="flex-shrink-0">
          <ContractPayerIcon parentPayer={resolvedPayer.parentPayer} />
        </span>
        <span className="flex-1 truncate">{resolvedPayer.name}</span>
      </div>
    )
  }
)
