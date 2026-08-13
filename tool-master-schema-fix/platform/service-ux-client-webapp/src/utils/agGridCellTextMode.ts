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

/**
 * Disables sorting for columns backed by string identifiers (e.g. Claim ID, Encounter ID,
 * Service ID, Patient ID). These IDs sort lexicographically as strings, which produces a
 * confusing order for numeric-looking values (e.g. "10" appearing before "2"), and there is
 * no meaningful use case for sorting by them, so sorting is disabled.
 *
 * For full ID column styling (monospace font + ellipsis + non-sortable), prefer ID_COLUMN_PROPS.
 */
export const NON_SORTABLE_ID_COLUMN: Pick<ColDef, 'sortable'> = {
  sortable: false
}

/**
 * Ellipsis text overflow + monospace font (Menlo/code font via cell-fixed-width-value CSS
 * class), with sortability left untouched so the column keeps whatever default it already had
 * (e.g. schema-driven sortable, or an explicit `sort: 'asc'`). Use this for fixed-width-styled
 * columns that are NOT system identifiers, such as procedure/charge codes.
 *
 * For system identifier columns (which should also be non-sortable), use ID_COLUMN_PROPS instead.
 *
 * @example
 * ```tsx
 * {
 *   field: 'procedureCode',
 *   ...MONOSPACE_COLUMN_PROPS,
 *   tooltipField: 'procedureCode'
 * }
 * ```
 */
export const MONOSPACE_COLUMN_PROPS: Pick<
  ColDef,
  'wrapText' | 'autoHeight' | 'cellClass'
> = {
  wrapText: false,
  autoHeight: false,
  cellClass: 'cell-fixed-width-value'
}

/**
 * Full column definition properties for system identifier columns (encounter ID, claim ID,
 * service ID, patient ID, etc.). Combines:
 * - Ellipsis text overflow (single line, no wrap)
 * - Monospace font (Menlo/code font via cell-fixed-width-value CSS class)
 * - Sorting disabled (IDs sort lexicographically, not numerically)
 *
 * Replaces the previous `...cellTextMode('ellipsis'), ...NON_SORTABLE_ID_COLUMN` pattern.
 *
 * @example
 * ```tsx
 * {
 *   field: 'encounterId',
 *   ...ID_COLUMN_PROPS,
 *   tooltipField: 'encounterId'
 * }
 * ```
 */
export const ID_COLUMN_PROPS: Pick<
  ColDef,
  'wrapText' | 'autoHeight' | 'cellClass' | 'sortable'
> = {
  ...MONOSPACE_COLUMN_PROPS,
  sortable: false
}
