import type { ColDef } from 'ag-grid-enterprise'

/**
 * Utility type to extract the `field` property from each column definition
 * in an array of column definitions (`ColDef[]`).
 *
 * Example:
 *
 * ```typescript
 * const mockColDefs: ColDef<ClaimSummaryEntity>[] = [
 *   { field: 'id', headerName: 'Claim ID' },
 *   { field: 'patientName', headerName: 'Patient Name' },
 *   { field: 'payer', headerName: 'Payer' }
 * ];
 *
 * const newOrder = ['patientName', 'id', 'payer'] satisfies FieldName<typeof mockColDefs>[]
 * ```
 */
export type FieldName<TColdefs extends ColDef[]> = TColdefs[number]['field']

export type FieldNames<TColdefs extends ColDef[]> = FieldName<TColdefs>[]

export type SortDirection = 'asc' | 'desc'

/**
 * Custom empty state message configuration for data grids
 * Used when there's no data and no filters are applied
 */
export interface EmptyStateMessage {
  title: string
  description?: string
}
/**
 * Generic table store interface.
 *
 * @deprecated This interface is part of the deprecated BaseTableStore pattern.
 * For new code, use BaseDataGridStore which uses DataGridState from
 * @/library-common-resources/types/dataGridState for state management.
 */
export interface TableStore<TEntity extends object> {
  colDefs: ColDef<TEntity>[]
  colDefsForMenu: ColDef<TEntity>[]
  columnVisibility: Record<keyof TEntity, boolean>
  allColumnOrder: Array<keyof TEntity>
  sortModel?: {
    field: keyof TEntity
    direction: 'asc' | 'desc'
  }
  pageSize: number
  currentPage: number
  columnMenuOpen: boolean
  canHideColumn: (columnId: keyof TEntity) => boolean
  setColDefs: (colDefs: ColDef<TEntity>[]) => void
  setColumnVisibility: (column: keyof TEntity, isVisible: boolean) => void
  updateColumnOrder: (order: Array<keyof TEntity>) => void
  resetToDefaultColumns: () => void
  updateSortModel: (field: keyof TEntity, direction: SortDirection) => void
  clearSortModel: () => void
  updatePageSize: (newPageSize: number) => void
  updateCurrentPage: (newPage: number) => void
  resetCurrentPage: () => void
  resetCurrentPageOnDataChange: () => void
  setColumnMenuOpen: (isOpen: boolean) => void
}

/**
 * Column behavior configuration.
 */
export interface ColumnBehaviorConfig<TEntity extends object> {
  // Columns that cannot be hidden (but can potentially be reordered)
  requiredColumns: Array<keyof TEntity>
  // Columns that cannot be reordered (but can potentially be hidden)
  fixedPositionColumns: Array<keyof TEntity>
  // Columns that cannot be dragged before these columns
  protectedColumns: Array<keyof TEntity>
  // Default column visibility to apply on reset
  defaultColumnVisibility?: Record<keyof TEntity, boolean>
}

/**
 * Column configuration interface - defines all properties for a column
 */
export interface ColumnConfig<TFieldName extends string> {
  id: TFieldName
  defaultVisible: boolean
  canHide: boolean
  defaultOrder: number
  defaultPinned?: 'left' | 'right' | null // Optional pinned position
  cellStyle?: React.CSSProperties // Optional style for the cell
}
