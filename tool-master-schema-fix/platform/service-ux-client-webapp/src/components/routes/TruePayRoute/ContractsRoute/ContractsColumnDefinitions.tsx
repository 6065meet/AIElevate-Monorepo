import type { ColDef, ICellRendererParams } from 'ag-grid-community'
import { BasicTag } from '@/service-design-system'
import { multiTagColumn } from '@/src/components/ui/DataGridMultiTagCell'
import { DateCellRenderer } from '@/src/components/ui/DateCellRenderer'
import { OrganizationIdRenderer } from '@/src/components/ui/OrganizationIdRenderer'
import type { ContractEntity } from '@/src/entities/ContractEntity'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import { dateFormatter } from '@/src/libs/helpers/dates'
import { ContractsStore } from '@/src/stores/ContractsStore'
import { actionsColumn } from '@/src/utils/agGridActionsColumn'
import { MONOSPACE_COLUMN_PROPS } from '@/src/utils/agGridCellTextMode'
import { ContractPayerNameAndIconCellRenderer } from '../ContractDetailsRoute/CellRenderers'
import { CONTRACT_COLUMN_WIDTHS } from '../shared/columnSizing'
import { ContractStatusCellRenderer } from './ContractStatusCellRenderer'
import { ContractsActionsMenuCellRenderer } from './ContractsActionsMenuCellRenderer'
import type { ContractColDef } from './schemas'

/**
 * Helper function to format date values for tooltips in the DataGrid.
 * Converts Date objects or date strings to ISO format and displays them as
 * MM/dd/yyyy. Uses calendar-date semantics so contract effective dates render
 * on the day they were entered regardless of the viewer's timezone.
 */
const formatDateTooltip = (value: unknown): string => {
  if (!value) return ''
  const isoDate = value instanceof Date ? value.toISOString() : String(value)
  return dateFormatter(isoDate).displayCalendarDate('MM/dd/yyyy')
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
  const resolveOrgName = (id: string) =>
    store.rootStore.stores.organizationsStore.allOrganizations?.find(
      org => org.id === id
    )?.name ?? id

  const columnDefs: ContractColDef<ContractEntity>[] = [
    {
      field: 'contractName',
      minWidth: CONTRACT_COLUMN_WIDTHS.name,
      flex: 4,
      pinned: 'left',
      sort: 'asc',
      ...MONOSPACE_COLUMN_PROPS,
      tooltipField: 'contractName'
    },
    {
      // Keyed on the denormalized payerName (like the All Standard Charges
      // table) so the column sorts by name via `sort=payerName`. Still rendered
      // as icon + name; the renderer prefers payerName and avoids a per-row
      // payers-store lookup.
      field: 'payerName',
      width: CONTRACT_COLUMN_WIDTHS.payer,
      cellRenderer: ContractPayerNameAndIconCellRenderer<ContractEntity>,
      tooltipValueGetter: params => params.data?.payerName ?? ''
    },
    {
      ...multiTagColumn<ContractEntity, string>({
        field: 'organizationIds',
        getItems: data => data.organizationIds,
        getItemLabel: resolveOrgName,
        renderTag: id => (
          <BasicTag variant="light" size="micro" shape="pill" textValue={id}>
            <OrganizationIdRenderer id={id} />
          </BasicTag>
        ),
        ariaLabel: t('common.labels.organizationIds'),
        colDef: { width: CONTRACT_COLUMN_WIDTHS.organizations }
      }),
      field: 'organizationIds'
    },
    {
      field: 'effectiveDateStart',
      width: CONTRACT_COLUMN_WIDTHS.effectiveDateStart,
      cellRenderer: (p: ICellRendererParams<ContractEntity>) => (
        <DateCellRenderer params={p} mode="calendar" />
      ),
      tooltipValueGetter: params => formatDateTooltip(params.value)
    },
    {
      field: 'effectiveDateEnd',
      width: CONTRACT_COLUMN_WIDTHS.effectiveDateEnd,
      cellRenderer: (p: ICellRendererParams<ContractEntity>) => (
        <DateCellRenderer params={p} mode="calendar" />
      ),
      tooltipValueGetter: params => formatDateTooltip(params.value)
    },
    {
      field: 'status',
      width: CONTRACT_COLUMN_WIDTHS.status,
      cellRenderer: ContractStatusCellRenderer,
      tooltipValueGetter: params => {
        if (!params.value) return ''
        const status = String(params.value)
        return status.charAt(0).toUpperCase() + status.slice(1).toLowerCase()
      }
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
