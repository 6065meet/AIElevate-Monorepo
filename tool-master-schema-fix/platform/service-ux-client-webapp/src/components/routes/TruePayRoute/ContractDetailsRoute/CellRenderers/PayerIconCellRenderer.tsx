import type { ICellRendererParams } from 'ag-grid-community'
import { observer } from 'mobx-react-lite'
import { Paragraph } from '@/service-design-system'
import { ContractPayerIcon } from '@/src/components/ui/ContractPayers/ContractPayerIcon'
import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import { PayerEntity } from '@/src/entities/PayerEntity'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

/**
 * Cell renderer for displaying the payer icon in grids.
 * Shows icon only (no name) — charges without payerName show "Unknown".
 */
export const PayerIconCellRenderer = observer(
  ({ data }: ICellRendererParams<ContractChargeEntity>) => {
    const { t } = useTypedI18n()
    const payerName = data?.payerName

    if (!payerName) {
      return (
        <div className="flex items-center justify-center h-full">
          <Paragraph lineHeight="tight" tone="muted" variant="caption">
            {t('common.unknown')}
          </Paragraph>
        </div>
      )
    }

    return (
      <div className="flex items-center justify-center h-full">
        <ContractPayerIcon
          parentPayer={PayerEntity.getParentPayerFromName(payerName)}
          payerName={payerName}
          tooltip={false}
        />
      </div>
    )
  }
)
