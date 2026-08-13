import type { ICellRendererParams } from 'ag-grid-community'
import { Paragraph } from '@/service-design-system'
import { PayerEntity } from '@/src/entities/PayerEntity'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { ContractPayerIcon } from './ContractPayerIcon'

export type EntityWithPayerName = {
  payerName?: string | null
}

interface CreatePayerIconCellRendererOptions<TData> {
  getPayerName?: (
    params: ICellRendererParams<TData>
  ) => string | null | undefined
  showUnknownFallback?: boolean
}

export function createPayerIconCellRenderer<TData extends EntityWithPayerName>(
  options: CreatePayerIconCellRendererOptions<TData> = {}
) {
  const { getPayerName, showUnknownFallback = true } = options

  return function PayerIconCellRenderer(params: ICellRendererParams<TData>) {
    const { t } = useTypedI18n()
    const payerName = getPayerName
      ? getPayerName(params)
      : params.data?.payerName

    if (!payerName) {
      if (!showUnknownFallback) {
        return null
      }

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
}
