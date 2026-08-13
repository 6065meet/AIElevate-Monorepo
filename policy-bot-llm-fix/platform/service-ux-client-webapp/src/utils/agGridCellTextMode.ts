import type { ColDef } from 'ag-grid-community'

/**
 * Text rendering modes for AG Grid cells
 * - 'ellipsis': Single line with ellipsis overflow (default for most data grids)
 * - 'wrap': Text wraps to multiple lines with auto-height
 * - 'interactive': Optimized for interactive elements like buttons/menus (no wrapper, proper overflow handling)
 */
export type CellTextMode = 'ellipsis' | 'wrap' | 'interactive'

/**
 * Converts a CellTextMode to AG Grid column properties
 *
 * @param mode - The text rendering mode to apply
 * @returns AG Grid column properties for wrapText, autoHeight, and cellClass
 *
 * @example
 * ```tsx
 * {
 *   field: 'description',
 *   headerName: 'Description',
 *   ...cellTextMode('wrap')
 * }
 * ```
 *
 * @example
 * ```tsx
 * {
 *   field: 'name',
 *   headerName: 'Name',
 *   ...cellTextMode('ellipsis')
 * }
 * ```
 */
export const cellTextMode = <TData = unknown>(
  mode: CellTextMode
): Pick<ColDef<TData>, 'wrapText' | 'autoHeight' | 'cellClass'> => {
  switch (mode) {
    case 'wrap':
      return {
        wrapText: true,
        autoHeight: true,
        cellClass: 'cell-text-wrap'
      }
    case 'ellipsis':
      return {
        wrapText: false,
        autoHeight: false,
        cellClass: 'cell-text-ellipsis'
      }
    case 'interactive':
      return {
        wrapText: false,
        autoHeight: false,
        cellClass: 'cell-interactive'
      }
  }
}

/**
 * Type-safe extension of ColDef that includes cellTextMode as a convenience property.
 * This type allows you to specify text rendering mode more intuitively.
 *
 * @example
 * ```tsx
 * const columnDefs: ColDefWithTextMode<MyRowData>[] = [
 *   {
 *     field: 'name',
 *     headerName: 'Name',
 *     cellTextMode: 'ellipsis'
 *   },
 *   {
 *     field: 'description',
 *     headerName: 'Description',
 *     cellTextMode: 'wrap'
 *   }
 * ]
 *
 * // Then convert before passing to AG Grid:
 * const processedColDefs = columnDefs.map(def => {
 *   const { cellTextMode, ...rest } = def
 *   return cellTextMode
 *     ? { ...rest, ...cellTextMode(cellTextMode) }
 *     : rest
 * })
 * ```
 */
export type ColDefWithTextMode<TData = unknown> = ColDef<TData> & {
  cellTextMode?: CellTextMode
}
