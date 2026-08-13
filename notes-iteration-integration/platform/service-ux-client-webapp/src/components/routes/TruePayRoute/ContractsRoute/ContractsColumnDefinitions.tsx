import type { ColDef, ICellRendererParams } from 'ag-grid-community'
import { DateCellRenderer } from '@/src/components/ui/DateCellRenderer'
import { OrganizationIdsRenderer } from '@/src/components/ui/OrganizationIdsRenderer'
import type { ContractEntity } from '@/src/entities/ContractEntity'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import { dateFormatter } from '@/src/libs/helpers/dates'
import { ContractsStore } from '@/src/stores/ContractsStore'
import { actionsColumn } from '@/src/utils/agGridActionsColumn'
import { cellTextMode } from '@/src/utils/agGridCellTextMode'
import { ContractPayerNameAndIconCellRenderer } from '../ContractDetailsRoute/CellRenderers'
import { getPayerTooltip } from '../shared/getPayerTooltip'
import { ContractStatusCellRenderer } from './ContractStatusCellRenderer'
import { ContractsActionsMenuCellRenderer } from './ContractsActionsMenuCellRenderer'
import type { ContractColDef } from './schemas'

/**
 * Helper function to format date values for tooltips in the DataGrid.
 * Converts Date objects or date strings to ISO format and displays them as MM/dd/yyyy.
 */
const formatDateTooltip = (value: unknown): string => {
  if (!value) return ''
  const isoDate = value instanceof Date ? value.toISOString() : String(value)
  return dateFormatter(isoDate, '').display('MM/dd/yyyy')
}

/**
 * Creates column definitions for the contracts DataGrid.
 * Note: The headerName property is automatically set via
 * the static ContractsStore.processColumnDefinitions() method for fields
 * with a matching translation key.
 */
export const createColumnDefinitions = (
  t: UseTypedI18n['t'],
  store: ContractsStore
): ColDef<ContractEntity>[] => {
  const columnDefs: ContractColDef<ContractEntity>[] = [
    {
      field: 'contractName',
      minWidth: 400,
      flex: 4,
      lockPosition: 'left',
      lockVisible: true,
      lockPinned: true,
      suppressMovable: true,
      pinned: 'left',
      sort: 'asc',
      ...cellTextMode('ellipsis'),
      tooltipField: 'contractName'
    },
    {
      field: 'payer',
      width: 200,
      cellRenderer: ContractPayerNameAndIconCellRenderer,
      tooltipValueGetter: params =>
        getPayerTooltip(params.data?.payer, store.rootStore.stores.payersStore)
    },
    {
      field: 'organizationIds',
      width: 200,
      cellRenderer: (p: ICellRendererParams<ContractEntity>) => (
        <OrganizationIdsRenderer ids={p.data?.organizationIds} maxVisible={1} />
      ),
      tooltipValueGetter: params => {
        const ids = params.data?.organizationIds
        if (!ids || (Array.isArray(ids) && ids.length === 0)) return ''
        const idsArray = Array.isArray(ids) ? ids : [ids]
        const organizationFilterStore =
          store.rootStore.stores.organizationFilterStore
        const names = idsArray
          .map(id => {
            const org = organizationFilterStore.allOrganizations?.find(
              org => org.id === id
            )
            return org?.name || id
          })
          .filter(Boolean)
        return names.join(', ')
      }
    },
    {
      field: 'effectiveDate',
      width: 150,
      cellRenderer: (p: ICellRendererParams<ContractEntity>) => (
        <DateCellRenderer params={p} />
      ),
      tooltipValueGetter: params => formatDateTooltip(params.value)
    },
    {
      field: 'endDate',
      width: 150,
      cellRenderer: (p: ICellRendererParams<ContractEntity>) => (
        <DateCellRenderer params={p} />
      ),
      tooltipValueGetter: params => formatDateTooltip(params.value)
    },
    {
      field: 'status',
      width: 160,
      minWidth: 160,
      cellRenderer: ContractStatusCellRenderer,
      tooltipValueGetter: params => {
        if (!params.value) return ''
        const status = String(params.value)
        return status.charAt(0).toUpperCase() + status.slice(1).toLowerCase()
      }
    },
    {
      field: 'hospitalName',
      width: 120,
      ...cellTextMode('ellipsis'),
      tooltipField: 'hospitalName'
    },
    {
      ...actionsColumn<ContractEntity>({
        t,
        cellRenderer: ContractsActionsMenuCellRenderer
      })
    }
  ]

  return ContractsStore.processColumnDefinitions(columnDefs, t)
}
