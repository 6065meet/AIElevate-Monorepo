import type { AgGridReact } from 'ag-grid-react'
import ColumnVisibilityAndOrderMenu from '@/src/components/ui/ColumnVisibilityAndOrderMenu'
import { useStores } from '@/src/hooks/useStores'
import {
  type ContractsRowData,
  DEFAULT_COLUMN_VISIBILITY
} from '@/src/stores/ContractsStore'
import type { ColumnBehaviorConfig } from '@/src/stores/GridStore/types'

interface ContractsColumnVisibilityAndOrderMenuProps {
  gridRef: React.RefObject<AgGridReact<ContractsRowData> | null>
}

const ContractsColumnVisibilityAndOrderMenu = ({
  gridRef
}: ContractsColumnVisibilityAndOrderMenuProps) => {
  const { contractsStore } = useStores()

  const config: ColumnBehaviorConfig<ContractsRowData> = {
    requiredColumns: ['contractName'], // Contract name cannot be hidden
    fixedPositionColumns: ['contractName'], // Contract name cannot be reordered
    protectedColumns: ['contractName'], // Nothing can be dragged before contract name
    defaultColumnVisibility: DEFAULT_COLUMN_VISIBILITY
  }

  return (
    <ColumnVisibilityAndOrderMenu
      gridRef={gridRef}
      store={contractsStore}
      config={config}
    />
  )
}

export default ContractsColumnVisibilityAndOrderMenu
