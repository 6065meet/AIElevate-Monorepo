import type { AgGridReact } from 'ag-grid-react'
import { observer } from 'mobx-react-lite'
import ColumnVisibilityAndOrderMenu from '@/src/components/ui/ColumnVisibilityAndOrderMenu'
import { useStores } from '@/src/hooks/useStores'
import type { EhrConnectionRowData } from '@/src/stores/EhrConnectionStore'
import { DEFAULT_COLUMN_VISIBILITY } from '@/src/stores/EhrConnectionStore'
import type { ColumnBehaviorConfig } from '@/src/stores/GridStore/types'

interface EhrConnectionColumnVisibilityAndOrderMenuProps {
  gridRef: React.RefObject<AgGridReact<EhrConnectionRowData> | null>
}

const EhrConnectionColumnVisibilityAndOrderMenu = observer(
  ({ gridRef }: EhrConnectionColumnVisibilityAndOrderMenuProps) => {
    const { ehrConnectionStore } = useStores()

    const config: ColumnBehaviorConfig<EhrConnectionRowData> = {
      requiredColumns: ['name'], // Name cannot be hidden
      fixedPositionColumns: ['name'], // Name cannot be reordered
      protectedColumns: ['name'], // Nothing can be dragged before name
      defaultColumnVisibility: DEFAULT_COLUMN_VISIBILITY
    }

    // Only render if column reordering is enabled
    if (!ehrConnectionStore.isColumnReorderingEnabled) {
      return null
    }

    return (
      <ColumnVisibilityAndOrderMenu
        gridRef={gridRef}
        store={ehrConnectionStore}
        config={config}
      />
    )
  }
)

export default EhrConnectionColumnVisibilityAndOrderMenu
