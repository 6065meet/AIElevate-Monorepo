import type { ColDef } from 'ag-grid-community'

export const PAYER_ICON_COLUMN_WIDTH = 122

export const payerIconColumnSizing = <TData = unknown>(): Pick<
  ColDef<TData>,
  'width' | 'minWidth' | 'maxWidth' | 'resizable' | 'suppressAutoSize'
> => ({
  width: PAYER_ICON_COLUMN_WIDTH,
  minWidth: PAYER_ICON_COLUMN_WIDTH,
  maxWidth: PAYER_ICON_COLUMN_WIDTH,
  resizable: false,
  suppressAutoSize: true
})
