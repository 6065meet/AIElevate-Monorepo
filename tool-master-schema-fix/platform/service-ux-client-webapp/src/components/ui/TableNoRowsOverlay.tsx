import type { GridApi } from 'ag-grid-community'
import { FilterAwareNoRowsOverlay } from '@/service-design-system'

/**
 * Default no-rows overlay for FancyDataTable.
 * Shows "No data" and, when any AG Grid filter is active, appends the standard
 * "Try adjusting your search or filters" hint.
 * AG Grid passes `api` automatically to React FC overlay components.
 */
const TableNoRowsOverlay = (props: { api?: GridApi<unknown> }) => (
  <FilterAwareNoRowsOverlay api={props.api} />
)

export default TableNoRowsOverlay
