import type { ColDef } from 'ag-grid-community'
import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import { ContractStandardChargeMethodologyCellRenderer } from '../ContractDetailsRoute/CellRenderers'
import {
  getMethodologyCellStyle,
  getMethodologyTooltip
} from './getMethodologyTooltip'

type MethodologyTooltipStore = Parameters<typeof getMethodologyTooltip>[1]

export const createMethodologyIconColumn = (
  store: MethodologyTooltipStore
): ColDef<ContractChargeEntity> & { field: 'methodology' } => ({
  colId: 'methodologyIcon',
  field: 'methodology',
  width: 60,
  maxWidth: 60,
  pinned: 'left',
  lockPinned: true,
  lockPosition: 'left',
  suppressMovable: true,
  sortable: false,
  filter: false,
  lockVisible: true,
  suppressColumnsToolPanel: true,
  resizable: false,
  suppressAutoSize: true,
  cellRenderer: ContractStandardChargeMethodologyCellRenderer,
  tooltipValueGetter: params => getMethodologyTooltip(params, store),
  cellStyle: getMethodologyCellStyle,
  headerName: ' ',
  headerTooltip: 'Methodology'
})
