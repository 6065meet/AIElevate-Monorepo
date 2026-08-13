import type { ICellRendererParams } from 'ag-grid-community'
import { observer } from 'mobx-react-lite'
import { Paragraph } from '@/service-design-system'
import { ContractPayerIcon } from '@/src/components/ui/ContractPayers/ContractPayerIcon'
import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

/**
 * Cell renderer for displaying the payer icon in grids.
 * - Shows payer logo/avatar if payer is found in PayersStore
 * - Shows "Unknown" text (no icon) if payer is not found
 */
export const PayerIconCellRenderer = observer(
  ({ data }: ICellRendererParams<ContractChargeEntity>) => {
    const { payersStore } = useStores()
    const { t } = useTypedI18n()
    const payerId = data?.payerId

    if (!payerId) {
      payersStore.logger.error(
        'PayerIconCellRenderer: No payerId found in row data'
      )
      return null
    }

    // Look up payer entity from store
    const payerEntity = payersStore.getPayerById(payerId)

    // If payer not found, show "Unknown" text
    if (!payerEntity) {
      return (
        <div className="flex items-center justify-center h-full">
          <Paragraph className="text-xs text-muted-foreground">
            {t('common.unknown')}
          </Paragraph>
        </div>
      )
    }

    // Show payer icon/avatar (uses payer name from store)
    return (
      <div className="flex items-center justify-center h-full">
        <ContractPayerIcon
          parentPayer={payerEntity.parentPayer}
          payerName={payerEntity.name}
          tooltip={false}
        />
      </div>
    )
  }
)
