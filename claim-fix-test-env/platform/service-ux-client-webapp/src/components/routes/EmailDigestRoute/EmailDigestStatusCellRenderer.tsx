import type { ICellRendererParams } from 'ag-grid-community'
import { observer } from 'mobx-react-lite'
import type { EmailDigestDomain } from '@/library-common-resources/validators/domains/EmailDigest'
import type { BasicTagSize } from '@/service-design-system'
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
  ({ value, size = 'micro' }: EmailDigestStatusCellRendererProps) => {
    if (!value) return null

    return (
      <div className="flex items-center h-full">
        <EmailDigestStatus
          status={value as EmailDigestDomain.EmailDigestSchedulerStatusEnum}
          size={size}
        />
      </div>
    )
  }
)
