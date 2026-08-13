import type { ICellRendererParams } from 'ag-grid-community'
import { observer } from 'mobx-react-lite'
import type { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import type { BasicTagSize } from '@/service-design-system'
import type { ContractsRowData } from '@/src/stores/ContractsStore'
import { ContractStatus } from './ContractStatus'

interface ContractStatusCellRendererProps
  extends ICellRendererParams<
    ContractsRowData,
    ContractDomain.ContractStatusEnum
  > {
  size?: BasicTagSize
}

/**
 * Cell renderer component for displaying contract status in ag-grid table.
 * Uses the ContractStatus component to render the status with appropriate styling.
 * Wraps in a flex container for proper vertical alignment within the cell.
 */
export const ContractStatusCellRenderer = observer(
  ({ value, size = 'micro' }: ContractStatusCellRendererProps) => {
    if (!value) return null

    return (
      <div className="flex items-center h-full">
        <ContractStatus status={value} size={size} />
      </div>
    )
  }
)
