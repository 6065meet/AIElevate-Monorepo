import type { ICellRendererParams } from 'ag-grid-community'
import { observer } from 'mobx-react-lite'
import type { BasicTagSize } from '@/service-design-system'
import { DisplayValue } from '@/src/components/ui/DisplayValue'
import type { EmailDigestSchedulerEntity } from '@/src/entities/EmailDigestSchedulerEntity'
import { EmailDigestFrequency } from './EmailDigestFrequency'

interface EmailDigestFrequencyCellRendererProps
  extends ICellRendererParams<EmailDigestSchedulerEntity, string> {
  size?: BasicTagSize
}

/**
 * Cell renderer component for displaying email digest scheduler frequency in ag-grid table.
 * Uses the EmailDigestFrequency component to render the frequency with appropriate styling.
 * Wraps in a flex container for proper vertical alignment within the cell.
 */
export const EmailDigestFrequencyCellRenderer = observer(
  ({ data, size = 'micro' }: EmailDigestFrequencyCellRendererProps) => {
    return (
      <DisplayValue
        value={data}
        render={entity => (
          <div className="flex items-center h-full">
            <EmailDigestFrequency entity={entity} size={size} />
          </div>
        )}
      />
    )
  }
)
