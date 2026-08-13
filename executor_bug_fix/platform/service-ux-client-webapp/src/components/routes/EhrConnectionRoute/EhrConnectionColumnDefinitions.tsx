import type { ColDef, ICellRendererParams } from 'ag-grid-community'
import {
  type EhrConnectionColumnField,
  EhrConnectionRouteSelectors
} from '@/library-common-resources/testing/selectors/pages/EhrConnectionRoute'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import type {
  EhrConnectionRowData,
  EhrConnectionStore
} from '@/src/stores/EhrConnectionStore'
import { cellTextMode } from '@/src/utils/agGridCellTextMode'
import {
  createActionsMenuCellRenderer,
  createFrequencyCellRenderer,
  createStatusCellRenderer,
  SystemCellRenderer,
  UpdatedAtCellRenderer
} from './cellRenderers'

/**
 * Props for creating column definitions
 */
interface CreateEhrConnectionColumnsProps {
  t: UseTypedI18n['t']
  onEdit: (rowData: EhrConnectionRowData) => void
  onTestConnection: (rowData: EhrConnectionRowData) => void
  onDelete: (rowData: EhrConnectionRowData) => void
  onEhrNoteToggle: (rowData: EhrConnectionRowData) => void
  canEnableEhrNoteUpload: boolean
  ehrConnectionStore: EhrConnectionStore
}

/**
 * Helper to create a column definition with type-safe field names.
 * Ensures the field matches both EhrConnectionRowData keys and selector definitions.
 */
type TypedColDef<K extends EhrConnectionColumnField> =
  ColDef<EhrConnectionRowData> & {
    field: K
  }

/**
 * Creates column definitions for the EHR connection grid
 */
export const createEhrConnectionColumns = ({
  t,
  onEdit,
  onTestConnection,
  onDelete,
  onEhrNoteToggle,
  canEnableEhrNoteUpload,
  ehrConnectionStore
}: CreateEhrConnectionColumnsProps): ColDef<EhrConnectionRowData>[] => {
  return [
    {
      field: EhrConnectionRouteSelectors.columns.name,
      headerName: t('routes.ehrConnection.columns.name'),
      minWidth: 100,
      flex: 10,
      sort: 'asc',
      pinned: 'left',
      comparator: (valueA: string, valueB: string) => {
        return valueA.toLowerCase().localeCompare(valueB.toLowerCase())
      }
    },
    {
      field: EhrConnectionRouteSelectors.columns.system,
      headerName: t('routes.ehrConnection.columns.system'),
      width: 150,
      pinned: 'left',
      cellRenderer: SystemCellRenderer
    },
    {
      field: EhrConnectionRouteSelectors.columns.status,
      headerName: t('routes.ehrConnection.columns.status'),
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
      cellRenderer: createStatusCellRenderer({ ehrConnectionStore })
    },
    {
      field: EhrConnectionRouteSelectors.columns.updatedAt,
      headerName: t('routes.ehrConnection.columns.lastUpdated'),
      width: 200,
      cellRenderer: UpdatedAtCellRenderer
    },
    {
      field: EhrConnectionRouteSelectors.columns.frequency,
      headerName: t('routes.ehrConnection.columns.frequency'),
      width: 150,
      cellRenderer: createFrequencyCellRenderer({ t })
    },
    {
      field: EhrConnectionRouteSelectors.columns.admins,
      headerName: t('routes.ehrConnection.columns.admins'),
      minWidth: 150,
      flex: 0.5,
      cellRenderer: (params: ICellRendererParams<EhrConnectionRowData>) => {
        const admins = params.value || '-'

        return admins
      }
    },
    {
      field: EhrConnectionRouteSelectors.columns.description,
      headerName: t('routes.ehrConnection.columns.description'),
      minWidth: 200,
      flex: 1,
      ...cellTextMode('wrap'),
      cellRenderer: (params: ICellRendererParams<EhrConnectionRowData>) =>
        params.value || '-'
    },
    {
      field: EhrConnectionRouteSelectors.columns.hostPort,
      headerName: t('routes.ehrConnection.columns.hostPort'),
      width: 180,
      cellRenderer: (params: ICellRendererParams<EhrConnectionRowData>) =>
        params.value || '-'
    },
    {
      field: EhrConnectionRouteSelectors.columns.database,
      headerName: t('routes.ehrConnection.columns.database'),
      width: 150,
      cellRenderer: (params: ICellRendererParams<EhrConnectionRowData>) =>
        params.value || '-'
    },
    {
      colId: EhrConnectionRouteSelectors.columns.actions,
      width: 60,
      maxWidth: 60,
      headerName: '',
      sortable: false,
      filter: false,
      resizable: false,
      pinned: 'right',
      lockPinned: true,
      lockVisible: true,
      suppressMovable: true,
      suppressColumnsToolPanel: true,
      ...cellTextMode('interactive'),
      cellRenderer: createActionsMenuCellRenderer(
        onEdit,
        onTestConnection,
        onDelete,
        onEhrNoteToggle,
        canEnableEhrNoteUpload,
        t
      )
    }
  ]
}
