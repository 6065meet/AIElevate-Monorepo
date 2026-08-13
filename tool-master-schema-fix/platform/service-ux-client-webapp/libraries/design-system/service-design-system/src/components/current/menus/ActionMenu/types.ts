import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

export type ActionMenuAlignment = 'flex-start' | 'center' | 'flex-end'

export type ActionMenuIcon = LucideIcon | ReactNode

export interface ActionMenuCellRendererParams<TData = unknown> {
  data?: TData | null
}

export interface BaseActionsMenuItem<TData = unknown> {
  /** Unique identifier for the menu item. */
  id: string
  /** The label text to display. */
  label: string
  /** Handler function when the menu item is clicked. */
  onAction: (rowData: TData) => void
  /** Optional icon component or rendered node. */
  icon?: ActionMenuIcon
  /** Optional tooltip content to display. */
  tooltip?: ReactNode
  /** Optional condition to show or hide the menu item. */
  show?: boolean | ((rowData: TData) => boolean)
  /** Optional condition to disable the menu item. */
  isDisabled?: boolean | ((rowData: TData) => boolean)
}

export type ActionsMenuItem<TData = unknown> = BaseActionsMenuItem<TData>
