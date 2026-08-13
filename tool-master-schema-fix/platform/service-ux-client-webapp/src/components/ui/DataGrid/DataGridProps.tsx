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
 * Row-selection shorthand.
 *
 * - `'single'`: one row at a time, via checkbox or row click.
 * - `'multiple'`: many rows, with a header "select all" checkbox.
 *
 * DataGrid expands this into the underlying AG Grid configuration so callers
 * don't repeat the verbose option object. Additional AG Grid selection options
 * are intentionally not exposed until a concrete need arises.
 */
export type DataGridRowSelectionMode = 'single' | 'multiple'

/**
 * Simplified, row-model-agnostic selection payload emitted by DataGrid.
 *
 * Shields callers from AG Grid's row-model quirks (e.g. server-side "select
 * all" not being reflected by `api.getSelectedRows()`). The same data is also
 * available reactively on the store via `selectedRows` / `selectedRowCount`.
 */
export interface DataGridSelectionChange<TData> {
  /** The currently selected rows (correct for both client- and server-side). */
  rows: TData[]
  /** Number of currently selected rows. */
  count: number
}

/**
 * Props for the DataGrid component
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
   * Inline layout renders them with the search controls; popover layout renders them in a trailing actions area.
   */
  customActions?: React.ReactNode

  /**
   * Whether to render the built-in toolbar (filters/search/count)
   * @default true
   */
  showToolbar?: boolean

  /**
   * Optional DOM target where the toolbar should be rendered via portal.
   * When omitted, toolbar renders inline within DataGrid.
   */
  toolbarPortalTarget?: HTMLElement | null

  /**
   * Callback for row clicked events
   */
  onRowClicked?: (event: RowClickedEvent<TData>) => void

  /**
   * Opt-in row selection. Pass `'single'` or `'multiple'`; DataGrid expands it
   * into the underlying AG Grid configuration.
   */
  rowSelection?: DataGridRowSelectionMode

  /**
   * Callback for row selection changes.
   *
   * Receives a simplified, row-model-agnostic payload. For most cases prefer
   * reading `store.selectedRows` / `store.selectedRowCount` reactively instead.
   */
  onSelectionChanged?: (selection: DataGridSelectionChange<TData>) => void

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
