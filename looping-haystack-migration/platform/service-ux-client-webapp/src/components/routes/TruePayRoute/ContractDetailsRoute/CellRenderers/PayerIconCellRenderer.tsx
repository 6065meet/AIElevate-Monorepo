import type { ICellRendererParams } from 'ag-grid-community'
import { observer } from 'mobx-react-lite'
import { ContractPayerIcon } from '@/src/components/ui/ContractPayers/ContractPayerIcon'
import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import { PayerEntity } from '@/src/entities/PayerEntity'
import { useStores } from '@/src/hooks/useStores'

/**
 * Cell renderer for displaying just the payer icon (no name)
 * Used in the All Standard Charges grid to show payer at a glance
 */
export const PayerIconCellRenderer = observer(
  ({ data }: ICellRendererParams<ContractChargeEntity>) => {
    const { contractPayersStore } = useStores()

    if (!data?.payerId) {
      return null
    }

    // Look up the full payer information from the store to get the correct name
    const payerInfo = contractPayersStore.payers.find(
      p => p.id === data.payerId
    )

    // Create a PayerEntity with the actual payer name to determine the parent payer
    const payer = new PayerEntity({
      payer_id: data.payerId,
      payer_name: payerInfo?.name || data.payerId
    })

    return (
      <div className="flex items-center justify-center h-full">
        <ContractPayerIcon parentPayer={payer.parentPayer} tooltip={false} />
      </div>
    )
  }
)
