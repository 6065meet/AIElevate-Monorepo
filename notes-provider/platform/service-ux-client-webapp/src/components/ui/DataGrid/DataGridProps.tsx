import type {
  ColDef,
  FirstDataRenderedEvent,
  RowClassParams,
  RowClickedEvent
} from 'ag-grid-enterprise'
import type { AgGridReact } from 'ag-grid-react'
import type { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { BaseDataGridStore, BaseUrlState } from '@/src/stores/GridStore'
import type { DataGridFilterUIOverrides } from './DataGridFilterUIOverrides'
import type { DataGridUrlSync } from './DataGridUrlSync'

/**
 * Props for the DataGrid component
 * @template TData - The type of data for each row in the grid
 * @template TColumnId - Union type of all possible column IDs (default: string)
 * @template TSortableColumnId - Union type of sortable column IDs (default: TColumnId)
 * @template TFilterKey - Union type of filter keys (default: string)
 * @template TUrlState - URL state schema type (must extend BaseUrlState<TSortableColumnId>)
 */

export interface DataGridProps<
  TData extends object,
  TColumnId extends string = string,
  TSortableColumnId extends TColumnId = TColumnId,
  TFilterKey extends string = string,
  TUrlState extends
    BaseUrlState<TSortableColumnId> = BaseUrlState<TSortableColumnId>
> {
  /**
   * Ref to the AgGridReact instance
   * Accepts refs that may initially be null
   */
  ref?: React.RefObject<AgGridReact<TData> | null>
  /**
   * Store that provides column definitions, datasource, filters, and state
   */
  store: BaseDataGridStore<
    TData,
    TColumnId,
    TSortableColumnId,
    TFilterKey,
    TUrlState
  >

  /**
   * Column definitions for the grid
   * Function that takes translations and store, returns column definitions
   */
  createColumnDefinitions: (
    t: ReturnType<typeof useTypedI18n>['t'],
    store: BaseDataGridStore<
      TData,
      TColumnId,
      TSortableColumnId,
      TFilterKey,
      TUrlState
    >
  ) => ColDef<TData>[]

  /**
   * Optional UI customizations for filters by filter key
   * Allows customizing how filter options are rendered and other UI aspects
   */
  filterUIOverrides?: DataGridFilterUIOverrides<TData>

  /**
   * Optional custom actions (e.g., buttons) to render in the filter bar
   * Rendered between the filters and the search field
   */
  customActions?: React.ReactNode

  /**
   * Callback for row clicked events
   */
  onRowClicked?: (event: RowClickedEvent<TData>) => void

  /**
   * Callback for first data rendered event
   * Useful for operations that should happen once after initial data load
   */
  onFirstDataRendered?: (event: FirstDataRenderedEvent<TData>) => void

  /**
   * Function to get row CSS class(es)
   */
  getRowClass?: (params: RowClassParams<TData>) => string | string[] | undefined

  /**
   * Test ID key for testing
   */
  testIdKey?: string

  /**
   * Optional URL synchronization configuration
   * When provided, enables automatic sync between URL params and store state
   */
  urlSync?: DataGridUrlSync<TSortableColumnId, TUrlState>

  /**
   * Whether to clear the page cache when the component mounts
   * Defaults to true to ensure fresh data on each page load
   * Set to false for grids that should persist cache across page navigation
   */
  clearCacheOnMount?: boolean
}
