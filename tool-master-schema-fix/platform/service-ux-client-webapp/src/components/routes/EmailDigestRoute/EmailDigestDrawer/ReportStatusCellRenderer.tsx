import type { ICellRendererParams } from 'ag-grid-community'
import { observer } from 'mobx-react-lite'
import { BasicTag, BasicTagGroup, DisplayValue } from '@/service-design-system'
import type { EmailDigestReportEntity } from '@/src/entities/EmailDigestReportEntity'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

const TRANS_BASE = 'routes.emailDigest.drawer.tabs.reports' as const

const REPORT_STATUS_VARIANT_MAP: Record<
  'success' | 'partial_success' | 'failure',
  'green' | 'yellow' | 'red'
> = {
  success: 'green',
  partial_success: 'yellow',
  failure: 'red'
}

export const ReportStatusCellRenderer = observer(
  ({ data }: ICellRendererParams<EmailDigestReportEntity>) => {
    const { t } = useTypedI18n()

    const status = data?.status

    if (!status) {
      return <DisplayValue />
    }

    const label = t(`${TRANS_BASE}.status.${status}`)
    const variant = REPORT_STATUS_VARIANT_MAP[status]

    return (
      <div className="flex items-center h-full">
        <BasicTagGroup items={[{ id: status }]} aria-label={label}>
          {item => (
            <BasicTag
              key={item.id}
              textValue={label}
              variant={variant}
              size="micro"
              shape="pill"
            >
              {label}
            </BasicTag>
          )}
        </BasicTagGroup>
      </div>
    )
  }
)
