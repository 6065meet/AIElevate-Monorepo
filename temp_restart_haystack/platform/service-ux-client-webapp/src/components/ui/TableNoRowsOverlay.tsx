import type { GridApi } from 'ag-grid-community'
import { FilterAwareNoRowsOverlay } from '@/src/components/ui/GridEmptyState'

/**
 * Default no-rows overlay for FancyDataTable.
 * Shows "No data" and, when any AG Grid filter is active, appends the standard
 * "Try adjusting your search or filters" hint.
 * AG Grid passes `api` automatically to React FC overlay components.
 */
const TableNoRowsOverlay = (props: {
  // biome-ignore lint/suspicious/noExplicitAny: AG Grid's GridApi uses generics internally
  api?: GridApi<any>
}) => <FilterAwareNoRowsOverlay api={props.api} />

export default TableNoRowsOverlay
