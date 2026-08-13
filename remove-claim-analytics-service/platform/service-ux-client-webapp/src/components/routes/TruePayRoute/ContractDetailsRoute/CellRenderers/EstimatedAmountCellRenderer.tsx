import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'

/**
 * Cell renderer for the Estimated Amount column with icon
 */
export const EstimatedAmountCellRenderer = (params: {
  data: ContractChargeEntity
  t: UseTypedI18n['t']
}) => {
  return (
    <div className="flex items-center gap-2">
      <span>
        {params.data.estimatedAmount
          ? params.t('common.unitsFull.currency', {
              count: params.data.estimatedAmount
            })
          : '--'}
      </span>
    </div>
  )
}
