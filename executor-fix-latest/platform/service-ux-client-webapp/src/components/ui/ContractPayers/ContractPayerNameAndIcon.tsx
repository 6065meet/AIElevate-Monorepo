import type { PayerEntity } from '@/src/entities/PayerEntity'
import { cn } from '@/src/libs/utils'
import { ContractPayerIcon } from './ContractPayerIcon'

interface ContractPayerNameAndIconProps {
  payer: PayerEntity
  className?: string
}

export const ContractPayerNameAndIcon = ({
  payer,
  className
}: ContractPayerNameAndIconProps) => {
  return (
    <div className={cn('flex items-center gap-2', className)}>
      <span className="flex-shrink-0">
        <ContractPayerIcon parentPayer={payer.parentPayer} />
      </span>
      <span className="flex-1 truncate">{payer.name}</span>
    </div>
  )
}
