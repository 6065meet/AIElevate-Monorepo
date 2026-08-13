import type { ColDef, ICellRendererParams } from 'ag-grid-community'
import { EhrConnectionRouteSelectors } from '@/library-common-resources/testing/selectors/pages/EhrConnectionRoute'
import { DisplayValue } from '@/service-design-system'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import type {
  EhrConnectionRowData,
  EhrConnectionStore
} from '@/src/stores/EhrConnectionStore'
import { EhrConnectionStore as EhrConnectionStoreClass } from '@/src/stores/EhrConnectionStore'
import { actionsColumn } from '@/src/utils/agGridActionsColumn'
import { cellTextMode } from '@/src/utils/agGridCellTextMode'
import {
  createFrequencyCellRenderer,
  createStatusCellRenderer,
  EhrConnectionActionsMenuCellRenderer,
  LastProcessedAtCellRenderer,
  SystemCellRenderer,
  UpdatedAtCellRenderer
} from './cellRenderers'
import type { EhrConnectionColDef } from './schemas'

const TRANS_BASE = 'routes.ehrConnection' as const

/**
 * Creates column definitions for the EHR connection grid.
 * Note: The sortable and headerName properties are automatically set via
 * EhrConnectionStore.processColumnDefinitions().
 * - sortable: Set based on schema (set sortable: false explicitly if needed)
 * - headerName: Auto-generated from field using translation pattern
 */
export const createColumnDefinitions = (
  t: UseTypedI18n['t'],
  store: EhrConnectionStore,
  isOnboarding = false
): ColDef<EhrConnectionRowData>[] => {
  const columnDefs: EhrConnectionColDef[] = [
    {
      field: EhrConnectionRouteSelectors.columns.name,
      minWidth: 100,
      flex: 10,
      pinned: 'left',
      lockPosition: 'left',
      suppressMovable: true,
      lockPinned: true,
      lockVisible: true,
      sort: 'asc',
      comparator: (valueA: string, valueB: string) => {
        return valueA.toLowerCase().localeCompare(valueB.toLowerCase())
      }
    },
    {
      field: EhrConnectionRouteSelectors.columns.system,
      width: 150,
      pinned: 'left',
      cellRenderer: SystemCellRenderer
    },
    {
      field: EhrConnectionRouteSelectors.columns.status,
      width: 150,
      pinned: 'left',
      tooltipValueGetter: params => {
        const status = params.data?.status
        if (!status) return ''
        const errorCode = params.data?.errorCode
        if (status === 'error' && errorCode) {
          return t(`${TRANS_BASE}.errorCodes.${errorCode}` as const)
        }
        return ''
      },
      cellRenderer: createStatusCellRenderer({ ehrConnectionStore: store })
    },
    {
      field: EhrConnectionRouteSelectors.columns.updatedAt,
      width: 220,
      cellRenderer: UpdatedAtCellRenderer
    },
    {
      field: EhrConnectionRouteSelectors.columns.lastProcessedAt,
      width: 200,
      cellRenderer: LastProcessedAtCellRenderer
    },
    {
      field: EhrConnectionRouteSelectors.columns.frequency,
      width: 150,
      cellRenderer: createFrequencyCellRenderer({ t })
    },
    {
      field: EhrConnectionRouteSelectors.columns.admins,
      minWidth: 150,
      flex: 1,
      cellRenderer: (params: ICellRendererParams<EhrConnectionRowData>) => (
        <DisplayValue value={params.value} />
      )
    },
    {
      field: EhrConnectionRouteSelectors.columns.description,
      minWidth: 200,
      flex: 1,
      ...cellTextMode('wrap'),
      cellRenderer: (params: ICellRendererParams<EhrConnectionRowData>) => (
        <DisplayValue value={params.value} />
      )
    },
    {
      field: EhrConnectionRouteSelectors.columns.hostPort,
      width: 180,
      cellRenderer: (params: ICellRendererParams<EhrConnectionRowData>) => (
        <DisplayValue value={params.value} />
      )
    },
    {
      field: EhrConnectionRouteSelectors.columns.database,
      width: 150,
      cellRenderer: (params: ICellRendererParams<EhrConnectionRowData>) => (
        <DisplayValue value={params.value} />
      )
    },
    {
      ...actionsColumn<EhrConnectionRowData>({
        t,
        colId: EhrConnectionRouteSelectors.columns.actions,
        cellRenderer: EhrConnectionActionsMenuCellRenderer,
        overrides: {
          cellRendererParams: {
            isOnboarding
          }
        }
      })
    }
  ]

  return EhrConnectionStoreClass.processColumnDefinitions(columnDefs, t)
}
