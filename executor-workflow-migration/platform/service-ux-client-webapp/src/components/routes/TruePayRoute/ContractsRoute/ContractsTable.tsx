import type {
  ColDef,
  ColumnVisibleEvent,
  ICellRendererParams
} from 'ag-grid-community'
import type { AgGridReact } from 'ag-grid-react'
import { observer } from 'mobx-react-lite'
import { useEffect, useRef } from 'react'
import { BasicTag, BasicTagGroup } from '@/service-design-system'
import { ContractPayerNameAndIcon } from '@/src/components/ui/ContractPayers/ContractPayerNameAndIcon'
import { DateCellRenderer } from '@/src/components/ui/DateCellRenderer'
import FancyDataTable from '@/src/components/ui/FancyDataTable'
import { OrganizationIdsRenderer } from '@/src/components/ui/OrganizationIdsRenderer'
import { PayerEntity } from '@/src/entities/PayerEntity'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { ContractsRowData } from '@/src/stores/ContractsStore'
import { ContractStatusCellRenderer } from './ContractStatusCellRenderer'
import { ContractsActionsMenu } from './ContractsActionsMenu'
import ContractsColumnVisibilityAndOrderMenu from './ContractsColumnVisibilityAndOrderMenu'

export const ContractsTable = observer(() => {
  const { t } = useTypedI18n()
  const { contractsStore } = useStores()
  const gridRef = useRef<AgGridReact<ContractsRowData>>(null)

  // Initialize column definitions
  useEffect(() => {
    const initialColDefs: ColDef<ContractsRowData>[] = [
      {
        field: 'contractName',
        minWidth: 400,
        flex: 4,
        headerName: t(
          'routes.truePay.contracts.columns.contractName.headerName'
        ),
        cellRenderer: (p: ICellRendererParams<ContractsRowData>) => (
          <div className="flex items-center h-full gap-1">
            <span className="break-words">{p.data?.contractName}</span>
            {p.data?.contract._uploadUrl && (
              <BasicTagGroup>
                <BasicTag variant="yellow" size="micro" shape="tag">
                  {t('routes.truePay.contracts.uploadRequired')}
                </BasicTag>
              </BasicTagGroup>
            )}
          </div>
        )
      },
      {
        field: 'payer',
        width: 200,
        headerName: t('routes.truePay.contracts.columns.payer.headerName'),
        cellRenderer: (p: ICellRendererParams<ContractsRowData>) =>
          p.data?.payer && (
            <ContractPayerNameAndIcon
              payer={new PayerEntity({ id: p.data.payer, name: p.data.payer })}
            />
          )
      },
      {
        field: 'organizationIds',
        width: 200,
        headerName: t(
          'routes.truePay.contracts.columns.organizationIds.headerName'
        ),
        cellRenderer: (p: ICellRendererParams<ContractsRowData>) => (
          <OrganizationIdsRenderer
            ids={p.data?.organizationIds}
            maxVisible={1}
          />
        )
      },
      {
        field: 'effectiveDate',
        width: 150,
        headerName: t(
          'routes.truePay.contracts.columns.effectiveDate.headerName'
        ),
        cellRenderer: (p: ICellRendererParams<ContractsRowData>) => (
          <DateCellRenderer params={p} />
        )
      },
      {
        field: 'endDate',
        width: 150,
        headerName: t('routes.truePay.contracts.columns.endDate.headerName'),
        cellRenderer: (p: ICellRendererParams<ContractsRowData>) => (
          <DateCellRenderer params={p} />
        )
      },
      {
        field: 'status',
        width: 120,
        headerName: t('routes.truePay.contracts.columns.status.headerName'),
        cellRenderer: ContractStatusCellRenderer
      },
      {
        colId: 'actions',
        minWidth: 60,
        flex: 1,
        headerName: t('routes.truePay.contracts.columns.actions.headerName'),
        headerComponent: () => (
          <ContractsColumnVisibilityAndOrderMenu gridRef={gridRef} />
        ),
        cellRenderer: ContractsActionsMenu,
        sortable: false,
        filter: false,
        resizable: false
      }
    ]

    contractsStore.setColDefs(initialColDefs)
  }, [t, contractsStore])

  const handleColumnVisible = (event: ColumnVisibleEvent) => {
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

  return (
    <FancyDataTable<ContractsRowData>
      loading={contractsStore.isLoading}
      ref={gridRef}
      rowData={contractsStore.filteredRowData}
      columnDefs={contractsStore.colDefs}
      store={contractsStore}
      suppressRowSelection={true}
      onColumnVisible={handleColumnVisible}
      pagerLabels={{
        item: 'common.labels.contract',
        items: 'common.labels.contracts'
      }}
    />
  )
})
