import type { ColDef, ICellRendererParams } from 'ag-grid-community'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import { cellTextMode } from './agGridCellTextMode'

/**
 * Options for configuring an actions column
 */
export interface ActionsColumnOptions<TData = unknown> {
  /**
   * Translation function from useTypedI18n hook
   */
  t: UseTypedI18n['t']
  /**
   * The cell renderer for the actions column (required)
   */
  cellRenderer:
    | ((params: ICellRendererParams<TData>) => unknown)
    | string
    | { new (): unknown }
  /**
   * Column ID (defaults to 'actions')
   */
  colId?: string
  /**
   * Pin position (defaults to 'right')
   */
  pinned?: 'left' | 'right' | null
  /**
   * Column width (defaults to 70)
   */
  width?: number
  /**
   * Maximum column width (defaults to width value)
   */
  maxWidth?: number
  /**
   * Any additional column properties to override defaults
   */
  overrides?: Partial<ColDef<TData>>
}

/**
 * Creates a standardized actions column definition for AG Grid.
 * Actions columns are typically pinned left or right with locked position and visibility.
 *
 * @param options - Configuration options for the actions column
 * @returns AG Grid column definition for an actions column
 *
 * @example
 * ```tsx
 * // Basic usage with defaults (pinned right)
 * {
 *   ...actionsColumn({
 *     t,
 *     cellRenderer: MyActionsRenderer
 *   })
 * }
 * ```
 *
 * @example
 * ```tsx
 * // Pinned left with custom width
 * {
 *   ...actionsColumn({
 *     t,
 *     cellRenderer: MyActionsRenderer,
 *     pinned: 'left',
 *     width: 80
 *   })
 * }
 * ```
 *
 * @example
 * ```tsx
 * // With overrides
 * {
 *   ...actionsColumn({
 *     t,
 *     cellRenderer: MyActionsRenderer,
 *     colId: 'customActions',
 *     overrides: {
 *       lockVisible: false,
 *       suppressColumnsToolPanel: false
 *     }
 *   })
 * }
 * ```
 */
export const actionsColumn = <TData = unknown>(
  options: ActionsColumnOptions<TData>
): Omit<ColDef<TData>, 'field'> => {
  const {
    t,
    cellRenderer,
    colId = 'actions',
    pinned = 'right',
    width = 70,
    maxWidth = width,
    overrides = {}
  } = options

  // Determine lock position based on pinned position
  const lockPosition =
    pinned === 'left' ? 'left' : pinned === 'right' ? 'right' : undefined

  // Default configuration for actions columns
  const defaults: ColDef<TData> = {
    ...cellTextMode('interactive'),
    headerComponentParams: {
      menuIcon: 'menu'
    },
    suppressHeaderMenuButton: false,
    headerClass: 'actions-column-header',
    headerName: t('common.actions'),
    colId,
    width,
    maxWidth,
    sortable: false,
    filter: false,
    resizable: false,
    pinned: pinned ?? undefined,
    lockPosition,
    lockPinned: true,
    lockVisible: true,
    suppressMovable: true,
    suppressColumnsToolPanel: true,
    suppressFiltersToolPanel: true,
    suppressAutoSize: true,
    suppressSizeToFit: true,
    cellRenderer
  }

  // Merge defaults with overrides
  return {
    ...defaults,
    ...overrides
  }
}
