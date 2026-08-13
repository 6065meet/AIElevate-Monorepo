import type { ICellRendererParams } from 'ag-grid-community'
import { observer } from 'mobx-react-lite'
import { TestSelectors } from '@/library-common-resources/testing'
import type { BasicTagSize } from '@/service-design-system'
import { DisplayValue } from '@/service-design-system'
import { ErrorStatusBadgeWithTooltip } from '@/src/components/ui/ErrorStatusBadgeWithTooltip'
import type { EmailDigestSchedulerEntity } from '@/src/entities/EmailDigestSchedulerEntity'
import { useStores } from '@/src/hooks/useStores'
import { STATUS_LABEL_KEY_MAP } from './constants'
import { EmailDigestStatus } from './EmailDigestStatus'

const TRANS_BASE = 'routes.emailDigest.columns' as const
const EmailDigestRouteSelectors = TestSelectors.webapp.EmailDigestRouteSelectors

interface EmailDigestStatusCellRendererProps
  extends ICellRendererParams<EmailDigestSchedulerEntity, string> {
  size?: BasicTagSize
}

export const EmailDigestStatusCellRenderer = observer(
  ({ data, size = 'micro' }: EmailDigestStatusCellRendererProps) => {
    const { rootStore } = useStores()
    const { t } = rootStore.i18nHelpers

    return (
      <DisplayValue
        value={data}
        render={entity => {
          const errorMessage = entity.getErrorTooltipMessage(t)
          const statusLabel = t(STATUS_LABEL_KEY_MAP[entity.displayStatus])
          const isErrorDisplay = entity.displayStatus === 'error'

          return (
            <div className="flex items-center h-full">
              {isErrorDisplay ? (
                // No inline tooltipContent on purpose: the error message
                // shows as the CELL's tooltip (column tooltipValueGetter),
                // reachable by hover and keyboard alike.
                <ErrorStatusBadgeWithTooltip label={statusLabel} size={size} />
              ) : (
                <EmailDigestStatus
                  status={entity.status}
                  variantStatus={entity.displayStatus}
                  size={size}
                />
              )}
            </div>
          )
        }}
      />
    )
  }
)
