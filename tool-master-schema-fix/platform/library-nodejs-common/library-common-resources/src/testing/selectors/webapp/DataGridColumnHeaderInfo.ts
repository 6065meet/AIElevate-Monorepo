/**
 * DataGrid column header info tooltip selectors.
 * Inner header component that pairs a column label with an info tooltip.
 */

const DATA_GRID_COLUMN_HEADER_INFO_BASE =
  'data-grid-column-header-info' as const

export const DataGridColumnHeaderInfoSelectors = {
  /** testIdKey format for the info tooltip trigger/overlay, keyed by column field */
  tooltipKeyFormat: `${DATA_GRID_COLUMN_HEADER_INFO_BASE}-{field}`
} as const
