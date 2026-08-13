import type { AgGridReact } from 'ag-grid-react'
import type { ClaimSummaryEntity } from '@/src/entities/ClaimSummaryEntity'
import { useStores } from '@/src/hooks/useStores'
import { DEFAULT_COLUMN_VISIBILITY } from '@/src/stores/ClaimFlowStore'
import type { ColumnBehaviorConfig } from '@/src/stores/GridStore/types'
import ColumnVisibilityAndOrderMenu from '../../ui/ColumnVisibilityAndOrderMenu'

interface ClaimFlowColumnVisibilityAndOrderMenuProps {
  gridRef: React.RefObject<AgGridReact<ClaimSummaryEntity> | null>
}

const ClaimFlowColumnVisibilityAndOrderMenu = ({
  gridRef
}: ClaimFlowColumnVisibilityAndOrderMenuProps) => {
  const { claimFlowStore } = useStores()

  const config: ColumnBehaviorConfig<ClaimSummaryEntity> = {
    requiredColumns: ['id'], // Claim ID cannot be hidden
    fixedPositionColumns: [], // No columns are fixed in position (all can be reordered)
    protectedColumns: [], // No columns are protected from having others dropped before them
    defaultColumnVisibility: DEFAULT_COLUMN_VISIBILITY
  }

  return (
    <ColumnVisibilityAndOrderMenu
      gridRef={gridRef}
      store={claimFlowStore}
      config={config}
    />
  )
}

export default ClaimFlowColumnVisibilityAndOrderMenu
