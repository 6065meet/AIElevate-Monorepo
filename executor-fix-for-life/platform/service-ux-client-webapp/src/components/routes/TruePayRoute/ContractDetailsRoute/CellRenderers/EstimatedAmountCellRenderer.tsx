import { DisplayValue } from '@/src/components/ui/DisplayValue'
import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'

/**
 * Cell renderer for the Estimated Amount column with icon
 */
export const EstimatedAmountCellRenderer = (params: {
  data: ContractChargeEntity
  t: UseTypedI18n['t']
}) => {
  const formattedValue = params.data.estimatedAmount
    ? params.t('common.unitsFull.currency', {
        count: params.data.estimatedAmount
      })
    : undefined

  return (
    <div className="flex items-center gap-2">
      <span>
        <DisplayValue value={formattedValue} />
      </span>
    </div>
  )
}
