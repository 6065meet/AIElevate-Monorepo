import type { AgGridReact } from 'ag-grid-react'
import ColumnVisibilityAndOrderMenu from '@/src/components/ui/ColumnVisibilityAndOrderMenu'
import { useStores } from '@/src/hooks/useStores'
import {
  type AccountsRowData,
  DEFAULT_COLUMN_VISIBILITY
} from '@/src/stores/AccountsStore'
import type { ColumnBehaviorConfig } from '@/src/stores/GridStore/types'

interface AccountsColumnVisibilityAndOrderMenuProps {
  gridRef: React.RefObject<AgGridReact<AccountsRowData> | null>
}

const AccountsColumnVisibilityAndOrderMenu = ({
  gridRef
}: AccountsColumnVisibilityAndOrderMenuProps) => {
  const { accountsStore } = useStores()

  const config: ColumnBehaviorConfig<AccountsRowData> = {
    requiredColumns: ['email'], // Email cannot be hidden
    fixedPositionColumns: ['email'], // Email cannot be reordered
    protectedColumns: ['email'], // Nothing can be dragged before email
    defaultColumnVisibility: DEFAULT_COLUMN_VISIBILITY
  }

  return (
    <ColumnVisibilityAndOrderMenu
      gridRef={gridRef}
      store={accountsStore}
      config={config}
    />
  )
}

export default AccountsColumnVisibilityAndOrderMenu
