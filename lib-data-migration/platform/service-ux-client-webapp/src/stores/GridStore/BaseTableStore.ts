import type { ColDef, GridApi } from 'ag-grid-community'
import { action, computed, makeObservable, observable } from 'mobx'
import { isDefined } from '@/library-common-resources/utils/predicates'
import { BaseStore } from '@/src/stores/BaseStore'
import type { RootStore } from '@/src/stores/RootStore'
import {
  safeGetLocalStorageItem,
  safeSetLocalStorageItem
} from '../../libs/helpers/localStorage'
import type { ColumnConfig, TableStore } from './types'

type NonSortableFields =
  | 'actions'
  | 'has837'
  | 'ediFile'
  | 'lastUpdatedDisplay'
  | 'totals'

/**
 * AG Grid initial state interface for sort model persistence
 */
interface GridInitialState {
  sorting?: {
    sortModel: Array<{
      colId: string
      sort: 'asc' | 'desc'
    }>
  }
}

/**
 * Serializable table state for localStorage persistence
 */
export interface TableState<TEntity> {
  columnVisibility: Record<string, boolean>
  allColumnOrder: string[]
  sortModel?: {
    field: Exclude<keyof TEntity, NonSortableFields>
    direction: 'asc' | 'desc'
  }
  pageSize?: number
}

/**
 * Base configuration for a table store
 */
export interface BaseTableStoreConfig {
  /** Name of the table to help traceability */
  tableName: string
  /** Unique key for localStorage storage */
  storageKey: string
  /** Master column configuration */
  columnsConfig: ColumnConfig<string>[]
  /** Default column visibility */
  defaultColumnVisibility: Record<string, boolean>
  /** Default column order */
  defaultColumnOrder: string[]
  /** Default page size */
  defaultPageSize?: number
}

/**
 * Base class for table stores with localStorage persistence
 */
export abstract class BaseTableStore<TEntity extends object>
  extends BaseStore<BaseTableStoreConfig>
  implements TableStore<TEntity>
{
  @observable private $colDefs: ColDef<TEntity>[] = []
  @observable private $columnVisibility: Record<keyof TEntity, boolean>
  @observable private $allColumnOrder: Array<keyof TEntity>
  @observable private $sortModel?: {
    field: Exclude<keyof TEntity, NonSortableFields>
    direction: 'asc' | 'desc'
  }
  @observable private $pageSize: number
  @observable private $currentPage: number = 1
  @observable private $columnMenuOpen: boolean = false

  constructor(rootStore: RootStore, config: BaseTableStoreConfig) {
    super(rootStore, config)

    // Load persisted state or use defaults
    const persistedState = this._loadTableState()

    makeObservable(this)

    // Convert string-based state to typed state
    if (persistedState) {
      this.$columnVisibility = persistedState.columnVisibility as Record<
        keyof TEntity,
        boolean
      >
      this.$allColumnOrder = persistedState.allColumnOrder as Array<
        keyof TEntity
      >
      this.$sortModel = persistedState.sortModel
      this.$pageSize = persistedState.pageSize ?? config.defaultPageSize ?? 25
    } else {
      this.$columnVisibility = config.defaultColumnVisibility as Record<
        keyof TEntity,
        boolean
      >
      this.$allColumnOrder = config.defaultColumnOrder.filter(
        (id: string) => id !== 'actions'
      ) as Array<keyof TEntity>
      this.$sortModel = undefined
      this.$pageSize = config.defaultPageSize ?? 25
      this.$currentPage = 1
    }
  }

  /**
   * Public Methods
   */

  /**
   * Check if a column can be hidden based on the master configuration
   */
  canHideColumn(columnId: keyof TEntity): boolean {
    const columnConfig = this._options.columnsConfig.find(
      (config: ColumnConfig<string>) => config.id === (columnId as string)
    )
    return columnConfig?.canHide ?? false
  }

  /**
   * Apply persisted sort state to grid via AG Grid API
   */
  applyPersistedSortToGrid(gridApi: GridApi<TEntity> | null | undefined) {
    if (!this.$sortModel || !gridApi) return

    // Clear any existing sort first to ensure single-column sorting
    gridApi.applyColumnState({
      defaultState: { sort: null }
    })

    // Apply the persisted sort state
    gridApi.applyColumnState({
      state: [
        {
          colId: String(this.$sortModel.field),
          sort: this.$sortModel.direction
        }
      ],
      defaultState: { sort: null }
    })
  }

  /**
   * Get initial state for AG Grid including persisted sort state
   */
  getInitialState(): GridInitialState {
    const initialState: GridInitialState = {}

    if (this.$sortModel) {
      initialState.sorting = {
        sortModel: [
          {
            colId: String(this.$sortModel.field),
            sort: this.$sortModel.direction
          }
        ]
      }
    }

    return initialState
  }

  /**
   * Get a sortable field from a given field
   */
  getSortableField(
    field: keyof TEntity
  ): Exclude<keyof TEntity, NonSortableFields> {
    return field as Exclude<keyof TEntity, NonSortableFields>
  }

  /**
   * Get visible columns in their current order (excluding actions column)
   */
  getVisibleColumnOrder(): string[] {
    if (!this.$colDefs.length) {
      return this._options.defaultColumnOrder.filter(
        (id: string) => id !== 'actions'
      )
    }

    return this.$colDefs
      .filter(col => (col.field || col.colId) !== 'actions')
      .map(col => col.field || col.colId || '')
  }

  /**
   * Get column configuration by column ID
   */
  getColumnConfig(columnId: string): ColumnConfig<string> | undefined {
    return this._options.columnsConfig.find(
      (config: ColumnConfig<string>) => config.id === columnId
    )
  }

  /**
   * Computed Properties
   */

  /**
   * Gets the column definitions for AG Grid
   */
  @computed
  get colDefs(): ColDef<TEntity>[] {
    return this.$colDefs
  }

  /**
   * Gets the column visibility settings
   */
  @computed
  get columnVisibility(): Record<keyof TEntity, boolean> {
    return this.$columnVisibility
  }

  /**
   * Gets the complete column order
   */
  @computed
  get allColumnOrder(): Array<keyof TEntity> {
    return this.$allColumnOrder
  }

  /**
   * Gets the sort model
   */
  @computed
  get sortModel():
    | {
        field: Exclude<keyof TEntity, NonSortableFields>
        direction: 'asc' | 'desc'
      }
    | undefined {
    return this.$sortModel
  }

  /**
   * Gets the page size
   */
  @computed
  get pageSize(): number {
    return this.$pageSize
  }

  /**
   * Gets the current page
   */
  @computed
  get currentPage(): number {
    return this.$currentPage
  }

  /**
   * Gets the column menu open state
   */
  @computed
  get columnMenuOpen(): boolean {
    return this.$columnMenuOpen
  }

  /**
   * Get the visible column order (derived from allColumnOrder and columnVisibility)
   */
  @computed
  get visibleColumnOrder(): Array<keyof TEntity> {
    return this.$allColumnOrder.filter(
      columnId => this.$columnVisibility[columnId]
    )
  }

  /**
   * Get column definitions excluding the actions column and columns with hide: true (for use with ColumnVisibilityAndOrderMenu)
   */
  @computed
  get colDefsForMenu(): ColDef<TEntity>[] {
    return this.$colDefs.filter(colDef => {
      const columnId = colDef.field || colDef.colId
      return columnId && columnId !== 'actions' && !colDef.hide
    })
  }

  /**
   * Actions
   */

  /**
   * Update current page (in-memory only, not persisted)
   */
  @action
  updateCurrentPage(newPage: number): void {
    this.$currentPage = newPage
  }

  /**
   * Reset current page to first page
   */
  @action
  resetCurrentPage(): void {
    this.$currentPage = 1
  }

  /**
   * Reset current page when data changes (useful for filters, sorting changes)
   */
  @action
  resetCurrentPageOnDataChange(): void {
    this.$currentPage = 1
  }

  /**
   * Update page size and persist state
   */
  @action
  updatePageSize(newPageSize: number): void {
    this.$pageSize = newPageSize
    this.$currentPage = 1
    this._saveTableState()
  }

  /**
   * Update page size without persisting (for URL-driven state)
   */
  @action
  protected _updatePageSizeTransient(newPageSize: number): void {
    this.$pageSize = newPageSize
  }

  /**
   * Update column visibility without persisting (for URL-driven state)
   */
  @action
  protected _updateColumnVisibilityTransient(
    column: keyof TEntity,
    isVisible: boolean
  ): void {
    this.$columnVisibility = {
      ...this.$columnVisibility,
      [column]: isVisible
    }
  }

  /**
   * Apply current column visibility state to column definitions
   * This is useful after updating visibility programmatically (e.g., from URL state)
   */
  @action
  protected _applyColumnVisibilityToColDefs(): void {
    // Update colDefs to reflect current visibility state
    this.$colDefs = this.$colDefs.map(colDef => {
      const columnId = (colDef.field || colDef.colId) as keyof TEntity
      if (
        columnId &&
        columnId !== 'actions' &&
        this.$columnVisibility[columnId] !== undefined
      ) {
        return {
          ...colDef,
          hide: !this.$columnVisibility[columnId]
        }
      }
      return colDef
    })
  }

  /**
   * Update sort model without persisting (for URL-driven state)
   */
  @action
  protected _updateSortModelTransient(
    field: keyof TEntity,
    direction: 'asc' | 'desc'
  ): void {
    this.$sortModel = {
      field: this.getSortableField(field),
      direction
    }
  }

  /**
   * Clear sort model without persisting (for URL-driven state)
   */
  @action
  protected _clearSortModelTransient(): void {
    this.$sortModel = undefined
  }

  /**
   * Set column definitions and apply persisted column order
   */
  @action
  setColDefs(colDefs: ColDef<TEntity>[]): void {
    this.$colDefs = colDefs
    this._applyPersistedColumnOrder()
    this._applyPersistedSortToColDefs()
  }

  /**
   * Update column order and rearrange column definitions
   */
  @action
  updateColumnOrder(order: Array<keyof TEntity>): void {
    this.$allColumnOrder = order
    this._applyPersistedColumnOrder()
    this._saveTableState()
  }

  /**
   * Toggle visibility of a column
   */
  @action
  setColumnVisibility(column: keyof TEntity, isVisible: boolean): void {
    if (!this.canHideColumn(column)) return

    this.$columnVisibility = {
      ...this.$columnVisibility,
      [column]: isVisible
    }
    this._saveTableState()
  }

  /**
   * Update sort model and persist state
   */
  @action
  updateSortModel(field: keyof TEntity, direction: 'asc' | 'desc'): void {
    this.$sortModel = {
      field: this.getSortableField(field),
      direction
    }
    this._applyPersistedSortToColDefs()
    this._saveTableState()
  }

  /**
   * Clear sort model and persist state
   */
  @action
  clearSortModel(): void {
    this.$sortModel = undefined
    this._applyPersistedSortToColDefs()
    this._saveTableState()
  }

  /**
   * Set column menu open state
   */
  @action
  setColumnMenuOpen(isOpen: boolean): void {
    this.$columnMenuOpen = isOpen
  }

  /**
   * Reset table to default order, visibility, and page size
   */
  @action
  resetToDefaultColumns(): void {
    this.$columnVisibility = this._options.defaultColumnVisibility as Record<
      keyof TEntity,
      boolean
    >
    this.$allColumnOrder = this._options.defaultColumnOrder.filter(
      (col: string) => col !== 'actions'
    ) as Array<keyof TEntity>

    this.$sortModel = undefined
    this.$pageSize = this._options.defaultPageSize ?? 25
    this.$currentPage = 1

    this._clearTableState()
  }

  /**
   * Private Methods
   */

  /**
   * Apply persisted sort state directly to column definitions
   */
  private _applyPersistedSortToColDefs(): void {
    // Clear any existing sort from all columns first
    this.$colDefs = this.$colDefs.map(col => ({
      ...col,
      sort: undefined
    }))

    // If no sort model, we're done (all columns now have no sort)
    if (!this.$sortModel) return

    // Find the column that should be sorted
    const targetColumnIndex = this.$colDefs.findIndex(
      col => (col.field || col.colId) === this.$sortModel?.field
    )

    if (targetColumnIndex >= 0) {
      // Add sort to the target column
      this.$colDefs[targetColumnIndex] = {
        ...this.$colDefs[targetColumnIndex],
        sort: this.$sortModel.direction
      }
    }
  }

  /**
   * Apply persisted column order to column definitions
   */
  private _applyPersistedColumnOrder(): void {
    // Rearrange the column definitions based on the persisted order
    const reorderedColDefs = this.$allColumnOrder
      .map(colId =>
        this.$colDefs.find(col => (col.field || col.colId) === colId)
      )
      .filter(isDefined)

    // Find and append the actions column to keep it last
    const actionsColDef = this.$colDefs.find(
      col => (col.field || col.colId) === 'actions'
    )

    if (actionsColDef) {
      reorderedColDefs.push(actionsColDef)
    }

    // Update the column definitions state
    this.$colDefs = reorderedColDefs
  }

  /**
   * Load table state from localStorage
   */
  private _loadTableState(): TableState<TEntity> | null {
    const stored = safeGetLocalStorageItem<TableState<TEntity>>(
      this.rootStore.environment.localStorage,
      this._options.storageKey,
      {
        parseJson: true
      }
    )
    return stored as TableState<TEntity> | null
  }

  /**
   * Save current table state to localStorage
   */
  private _saveTableState(): void {
    const state: TableState<TEntity> = {
      columnVisibility: this.$columnVisibility as Record<string, boolean>,
      allColumnOrder: this.$allColumnOrder as string[],
      sortModel: this.$sortModel,
      pageSize: this.$pageSize
    }

    safeSetLocalStorageItem(
      this.rootStore.environment.localStorage,
      this._options.storageKey,
      state
    )
  }

  /**
   * Clear table state from localStorage
   */
  private _clearTableState(): void {
    safeSetLocalStorageItem(
      this.rootStore.environment.localStorage,
      this._options.storageKey,
      {
        columnVisibility: this._options.defaultColumnVisibility,
        allColumnOrder: this._options.defaultColumnOrder.filter(
          (col: string) => col !== 'actions'
        ),
        sortModel: undefined,
        pageSize: this._options.defaultPageSize ?? 25
      }
    )
  }

  /**
   * Static Methods
   */
}
