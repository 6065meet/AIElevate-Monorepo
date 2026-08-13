import type { ColDef, ICellRendererParams } from 'ag-grid-community'
import { EhrConnectionRouteSelectors } from '@/library-common-resources/testing/selectors/pages/EhrConnectionRoute'
import DisplayValue from '@/src/components/ui/DisplayValue'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import type {
  EhrConnectionRowDataLegacy,
  EhrConnectionStoreLegacy
} from '@/src/stores/EhrConnectionStoreLegacy'
import { EhrConnectionStoreLegacy as EhrConnectionStoreLegacyClass } from '@/src/stores/EhrConnectionStoreLegacy/EhrConnectionStoreLegacy'
import { actionsColumn } from '@/src/utils/agGridActionsColumn'
import { cellTextMode } from '@/src/utils/agGridCellTextMode'
import {
  createFrequencyCellRenderer,
  createStatusCellRenderer,
  EhrConnectionActionsMenuCellRenderer,
  SystemCellRenderer,
  UpdatedAtCellRenderer
} from './cellRenderers'
import type { EhrConnectionColDefLegacy } from './schemasLegacy'

/**
 * Creates column definitions for the EHR connection grid.
 * Note: The sortable and headerName properties are automatically set via
 * EhrConnectionStoreLegacy.processColumnDefinitions().
 * - sortable: Set based on schema (set sortable: false explicitly if needed)
 * - headerName: Auto-generated from field using translation pattern
 */
export const createColumnDefinitions = (
  t: UseTypedI18n['t'],
  store: EhrConnectionStoreLegacy,
  isOnboarding = false
): ColDef<EhrConnectionRowDataLegacy>[] => {
  const columnDefs: EhrConnectionColDefLegacy[] = [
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
          return t(`routes.ehrConnection.errorCodes.${errorCode}` as const)
        }
        return ''
      },
      cellRenderer: createStatusCellRenderer({
        ehrConnectionStoreLegacy: store
      })
    },
    {
      field: EhrConnectionRouteSelectors.columns.updatedAt,
      width: 200,
      cellRenderer: UpdatedAtCellRenderer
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
      cellRenderer: (
        params: ICellRendererParams<EhrConnectionRowDataLegacy>
      ) => <DisplayValue value={params.value} />
    },
    {
      field: EhrConnectionRouteSelectors.columns.description,
      minWidth: 200,
      flex: 1,
      ...cellTextMode('wrap'),
      cellRenderer: (
        params: ICellRendererParams<EhrConnectionRowDataLegacy>
      ) => <DisplayValue value={params.value} />
    },
    {
      field: EhrConnectionRouteSelectors.columns.hostPort,
      width: 180,
      cellRenderer: (
        params: ICellRendererParams<EhrConnectionRowDataLegacy>
      ) => <DisplayValue value={params.value} />
    },
    {
      field: EhrConnectionRouteSelectors.columns.database,
      width: 150,
      cellRenderer: (
        params: ICellRendererParams<EhrConnectionRowDataLegacy>
      ) => <DisplayValue value={params.value} />
    },
    {
      ...actionsColumn<EhrConnectionRowDataLegacy>({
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

  return EhrConnectionStoreLegacyClass.processColumnDefinitions(columnDefs, t)
}
