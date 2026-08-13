import type { ICellRendererParams } from 'ag-grid-community'
import { observer } from 'mobx-react-lite'
import { DisplayValue } from '@/service-design-system'
import type { EmailDigestReportEntity } from '@/src/entities/EmailDigestReportEntity'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

export const SendDateCellRenderer = observer(
  ({ data }: ICellRendererParams<EmailDigestReportEntity>) => {
    const { i18nFormatters } = useTypedI18n()

    return (
      <DisplayValue
        value={data?.emailSentAt}
        render={isoString => (
          <span>{i18nFormatters.DATETIME_SHORT(new Date(isoString))}</span>
        )}
      />
    )
  }
)
