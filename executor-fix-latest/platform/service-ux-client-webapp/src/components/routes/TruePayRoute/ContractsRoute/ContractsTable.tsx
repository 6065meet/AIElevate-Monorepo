import type { AgGridReact } from 'ag-grid-react'
import { observer } from 'mobx-react-lite'
import { useEffect, useRef } from 'react'
import FancyDataTable from '@/src/components/ui/FancyDataTable'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { ContractsRowData } from '@/src/stores/ContractsStore'
import { handleColumnVisible, handleRowClick } from './ContractsTable.handlers'
import { createColumnDefinitions } from './ContractsTableColumnDefinitions'

export const ContractsTable = observer(() => {
  const { t } = useTypedI18n()
  const { contractsStore } = useStores()
  const gridRef = useRef<AgGridReact<ContractsRowData>>(null)

  // Initialize column definitions
  useEffect(() => {
    const initialColDefs = createColumnDefinitions(t, gridRef)
    contractsStore.setColDefs(initialColDefs)
  }, [t, contractsStore, gridRef])

  return (
    <FancyDataTable<ContractsRowData>
      loading={contractsStore.isLoading}
      ref={gridRef}
      rowData={contractsStore.filteredRowData}
      columnDefs={contractsStore.colDefs}
      store={contractsStore}
      suppressRowSelection={true}
      onColumnVisible={handleColumnVisible(contractsStore)}
      onRowClicked={handleRowClick(contractsStore)}
      pagerLabels={{
        item: 'common.labels.contract',
        items: 'common.labels.contracts'
      }}
    />
  )
})
