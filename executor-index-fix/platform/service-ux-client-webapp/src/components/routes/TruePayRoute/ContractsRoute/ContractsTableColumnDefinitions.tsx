import type { ColDef, ICellRendererParams } from 'ag-grid-community'
import type { AgGridReact } from 'ag-grid-react'
import type { RefObject } from 'react'
import { BasicTag, BasicTagGroup } from '@/service-design-system'
import { ContractPayerNameAndIcon } from '@/src/components/ui/ContractPayers/ContractPayerNameAndIcon'
import { DateCellRenderer } from '@/src/components/ui/DateCellRenderer'
import { OrganizationIdsRenderer } from '@/src/components/ui/OrganizationIdsRenderer'
import { PayerEntity } from '@/src/entities/PayerEntity'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import type { ContractsRowData } from '@/src/stores/ContractsStore'
import { ContractStatusCellRenderer } from './ContractStatusCellRenderer'
import { ContractsActionsMenu } from './ContractsActionsMenu'
import ContractsColumnVisibilityAndOrderMenu from './ContractsColumnVisibilityAndOrderMenu'

/**
 * Creates column definitions for the contracts grid
 */
export const createColumnDefinitions = (
  t: UseTypedI18n['t'],
  gridRef: RefObject<AgGridReact<ContractsRowData> | null>
): ColDef<ContractsRowData>[] => {
  return [
    {
      field: 'contractName',
      minWidth: 400,
      flex: 4,
      headerName: t('routes.truePay.contracts.columns.contractName.headerName'),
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
        <OrganizationIdsRenderer ids={p.data?.organizationIds} maxVisible={1} />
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
}
