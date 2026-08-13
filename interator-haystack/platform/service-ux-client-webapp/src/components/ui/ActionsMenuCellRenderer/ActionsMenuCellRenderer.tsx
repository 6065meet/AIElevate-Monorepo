import type { ICellRendererParams } from 'ag-grid-community'
import type { LucideIcon } from 'lucide-react'
import { MoreVertical } from 'lucide-react'
import type { ReactNode } from 'react'
import {
  BasicMenu,
  MenuItem,
  Tooltip,
  TooltipTrigger
} from '@/service-design-system'

/**
 * Represents a single action menu item
 */
export interface ActionsMenuItem<TData = unknown> {
  /** Unique identifier for the menu item (used for testIds) */
  id: string
  /** The label text to display */
  label: string
  /** The icon component to display */
  icon: LucideIcon
  /** Handler function when the menu item is clicked */
  onAction: (rowData: TData) => void
  /** Optional tooltip content to display */
  tooltip?: ReactNode
  /** Optional condition to show/hide the menu item */
  show?: boolean | ((rowData: TData) => boolean)
}

/**
 * Props for the ActionsMenuCellRenderer
 */
export interface ActionsMenuCellRendererProps<TData = unknown> {
  /** The cell renderer params from ag-grid */
  params: ICellRendererParams<TData>
  /** Array of menu items to display */
  menuItems: ActionsMenuItem<TData>[]
  /** Optional test ID for the container */
  testId?: string
  /** Optional test ID key suffix (typically the row ID) */
  testIdKey?: string
  /** Optional test ID key for the menu button */
  menuTestIdKey?: string
}

/**
 * A generic actions menu cell renderer for AG Grid.
 * Provides a properly centered actions menu with customizable menu items.
 *
 * @example
 * ```tsx
 * // In column definitions:
 * {
 *   ...actionsColumn({
 *     cellRenderer: (params: ICellRendererParams<MyRowData>) => (
 *       <ActionsMenuCellRenderer
 *         params={params}
 *         testId="my-table-actions-container"
 *         menuTestIdKey="my-table-actions-menu"
 *         menuItems={[
 *           {
 *             id: 'edit',
 *             label: t('common.labels.edit'),
 *             icon: Pencil,
 *             onAction: (rowData) => handleEdit(rowData)
 *           },
 *           {
 *             id: 'delete',
 *             label: t('common.labels.delete'),
 *             icon: Trash2Icon,
 *             onAction: (rowData) => handleDelete(rowData)
 *           }
 *         ]}
 *       />
 *     )
 *   })
 * }
 * ```
 */
export const ActionsMenuCellRenderer = <TData = unknown>({
  params,
  menuItems,
  testId,
  testIdKey,
  menuTestIdKey
}: ActionsMenuCellRendererProps<TData>) => {
  const rowData = params.data
  if (!rowData) return null

  const iconSize = 16
  const iconClass = 'mr-1'
  const menuItemClass = 'mb-2'

  // Filter menu items based on show condition
  const visibleMenuItems = menuItems.filter(item => {
    if (item.show === undefined) return true
    if (typeof item.show === 'boolean') return item.show
    return item.show(rowData)
  })

  if (visibleMenuItems.length === 0) return null

  return (
    <div
      className="w-full text-center table"
      data-testid={testId}
      data-testid-key={testIdKey ?? (rowData as { id?: string }).id}
    >
      <BasicMenu
        icon={<MoreVertical size={iconSize} />}
        variant="ghost"
        size="sm"
        testIdKey={menuTestIdKey}
        buttonClassName="table-cell align-middle mx-auto"
        autoFocus={false}
      >
        {visibleMenuItems.map((item, index) => {
          const IconComponent = item.icon
          const menuItem = (
            <MenuItem
              key={item.id}
              onAction={() => item.onAction(rowData)}
              className={
                index < visibleMenuItems.length - 1 ? menuItemClass : undefined
              }
              id={item.id}
            >
              <IconComponent size={iconSize} className={iconClass} />
              {item.label}
            </MenuItem>
          )

          // Wrap with tooltip if provided
          if (item.tooltip) {
            return (
              <TooltipTrigger key={item.id}>
                {menuItem}
                <Tooltip>
                  <div className="max-w-[400px]">{item.tooltip}</div>
                </Tooltip>
              </TooltipTrigger>
            )
          }

          return menuItem
        })}
      </BasicMenu>
    </div>
  )
}
