import type { ICellRendererParams } from 'ag-grid-community'
import { observer } from 'mobx-react-lite'
import type { BasicTagSize } from '@/service-design-system'
import { DisplayValue } from '@/src/components/ui/DisplayValue'
import type { EmailDigestSchedulerEntity } from '@/src/entities/EmailDigestSchedulerEntity'
import { EmailDigestStatus } from './EmailDigestStatus'

interface EmailDigestStatusCellRendererProps
  extends ICellRendererParams<EmailDigestSchedulerEntity, string> {
  size?: BasicTagSize
}

/**
 * Cell renderer component for displaying email digest scheduler status in ag-grid table.
 * Uses the EmailDigestStatus component to render the status with appropriate styling.
 * Wraps in a flex container for proper vertical alignment within the cell.
 */
export const EmailDigestStatusCellRenderer = observer(
  ({ data, size = 'micro' }: EmailDigestStatusCellRendererProps) => {
    return (
      <DisplayValue
        value={data}
        render={entity => (
          <div className="flex items-center h-full">
            <EmailDigestStatus status={entity.status} size={size} />
          </div>
        )}
      />
    )
  }
)
