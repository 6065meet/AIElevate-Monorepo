import type { ICellRendererParams } from 'ag-grid-community'
import { observer } from 'mobx-react-lite'
import { ContractPayerIcon } from '@/src/components/ui/ContractPayers/ContractPayerIcon'
import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import { useStores } from '@/src/hooks/useStores'

/**
 * Cell renderer for displaying just the payer icon (no name)
 * Used in the All Standard Charges grid to show payer at a glance
 */
export const PayerIconCellRenderer = observer(
  ({ data }: ICellRendererParams<ContractChargeEntity>) => {
    const { payersStore } = useStores()
    const payerId = data?.payerId
    if (!payerId) {
      payersStore.logger.error(
        'PayerIconCellRenderer: No payerId found in row data'
      )
      return null
    }

    // Look up the full payer information from the store to get the correct name
    const payerInfo = payersStore.payers.find(p => p.id === payerId)
    if (!payerInfo) {
      payersStore.logger.warn(
        `PayerIconCellRenderer: No payer found for ID ${payerId}, rendering default icon`
      )
    }

    return (
      <div className="flex items-center justify-center h-full">
        <ContractPayerIcon
          parentPayer={payerInfo?.parentPayer}
          tooltip={false}
        />
      </div>
    )
  }
)
