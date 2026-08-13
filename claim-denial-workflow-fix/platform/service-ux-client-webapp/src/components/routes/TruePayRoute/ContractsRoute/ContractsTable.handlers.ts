import type { ColumnVisibleEvent, RowClickedEvent } from 'ag-grid-community'
import { action } from 'mobx'
import { ROUTES } from '@/src/routes/config/routeConstants'
import type {
  ContractsRowData,
  ContractsStore
} from '@/src/stores/ContractsStore'

export const handleColumnVisible = action(
  (contractsStore: ContractsStore) => (event: ColumnVisibleEvent) => {
    const columnId = event.column?.getColId()

    if (event.visible === true || !columnId) return

    // When a column is hidden, clear the corresponding filter and hide it
    switch (columnId as keyof ContractsRowData) {
      case 'payer':
        contractsStore.clearPayerFilter()
        contractsStore.updateVisibleFilter('payer', false)
        break
      case 'organizationIds':
        contractsStore.clearOrganizationFilter()
        contractsStore.updateVisibleFilter('organizationIds', false)
        break
      case 'status':
        contractsStore.clearStatusFilter()
        contractsStore.updateVisibleFilter('status', false)
        break
      case 'contractName':
        contractsStore.clearContractNameFilter()
        contractsStore.updateVisibleFilter('contractName', false)
        break
      case 'effectiveDate':
        contractsStore.clearEffectiveDateFilter()
        contractsStore.updateVisibleFilter('effectiveDate', false)
        break
      case 'endDate':
        contractsStore.clearEndDateFilter()
        contractsStore.updateVisibleFilter('endDate', false)
        break
      default:
        break
    }
  }
)

export const handleRowClick = action(
  (contractsStore: ContractsStore) =>
    (event: RowClickedEvent<ContractsRowData>) => {
      if (!event.data?.contract.id)
        throw new Error('Contract ID is missing on row data')
      if (event.data?.contract._uploadUrl) {
        // If contract requires upload, navigate to create-contract route for editing
        contractsStore.navigate({
          to: ROUTES.TRUE_PAY_CREATE_CONTRACT_WITH_ID,
          params: { contractId: event.data.contract.id }
        })
        return
      }
      // Otherwise, navigate to contract details route
      contractsStore.navigate({
        to: ROUTES.TRUE_PAY_CONTRACT_DETAILS,
        params: { contractId: event.data.contract.id }
      })
    }
)
