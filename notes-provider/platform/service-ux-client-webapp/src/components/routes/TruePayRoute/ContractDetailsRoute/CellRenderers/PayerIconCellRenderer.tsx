import type { ICellRendererParams } from 'ag-grid-community'
import { observer } from 'mobx-react-lite'
import { useTranslation } from 'react-i18next'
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
    const { payersStore } = useStores()
    const { t } = useTranslation()
    const payerId = data?.payerId
    const payerName = data?.payerName

    if (!payerId) {
      payersStore.logger.error(
        'PayerIconCellRenderer: No payerId found in row data'
      )
      return null
    }

    // If we don't have a payer name in the row data, show "Unknown" text
    if (!payerName) {
      return (
        <span className="text-xs text-muted-foreground">
          {t('common.labels.unknown')}
        </span>
      )
    }

    // Create a temporary PayerEntity to derive the parentPayer from the payer name
    // This allows us to show the correct icon without needing the payers store to be loaded
    const tempPayerEntity = new PayerEntity({
      id: payerId,
      payer_name: payerName,
      external_payer_id: ''
    })

    return (
      <div className="flex items-center justify-center h-full">
        <ContractPayerIcon
          parentPayer={tempPayerEntity.parentPayer}
          payerName={payerName}
          tooltip={false}
        />
      </div>
    )
  }
)
