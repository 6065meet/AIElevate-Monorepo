import type { ReactNode } from 'react'
import { DisplayValue } from '@/service-design-system'
import { DataGridCellContent } from '@/src/components/ui/DataGridCellContent'
import { cn } from '@/src/libs/utils'
import {
  type GetItemLabelProp,
  type RenderTagProp,
  renderTagGroup,
  resolveMaxVisible,
  resolveRenderers
} from './multiTagShared'

export type { TagItem } from '@/src/types/tagItem'

// Single line, clipped to the column. `maxVisible="auto"` measures the column
// width and renders its own width-aware "+n" pill, so the list never wraps.
const DEFAULT_VISIBLE_TAG_LIST_CLASS_NAME = 'flex-nowrap gap-1 overflow-hidden'

export type DataGridMultiTagCellProps<TItem> = {
  items: readonly TItem[]
  /**
   * Controls how inline tags overflow into a "+n" pill. `'auto'` (the default)
   * sizes the visible tags to the column width and collapses the rest into a
   * width-aware "+n" pill that re-flows as the column resizes. Pass a number to
   * force a fixed visible count (values ≤ 0, NaN, Infinity fall back to `'auto'`).
   * @default 'auto'
   */
  maxVisible?: number | 'auto'
  fallback?: ReactNode
  /**
   * Accessible label for the tag group. Defaults to the item labels joined with
   * ", ". Override when the auto-computed string is not meaningful.
   */
  ariaLabel?: string
  className?: string
  tagGroupClassName?: string
  tagListClassName?: string
} & GetItemLabelProp<TItem> &
  RenderTagProp<TItem>

/**
 * Presentational multi-tag grid cell: renders the row's tags on a single line,
 * collapsing whatever does not fit into a width-aware "+n" pill. It deliberately
 * owns no tooltip — the full list is shown through the column's native ag-grid
 * tooltip (see {@link multiTagColumn}), which is keyboard-accessible and
 * scrollable. Use it only inside a data-grid cell.
 */
export function DataGridMultiTagCell<TItem>({
  items,
  renderTag: renderTagProp,
  getItemLabel: getItemLabelProp,
  maxVisible,
  fallback = <DisplayValue />,
  ariaLabel,
  className,
  tagGroupClassName,
  tagListClassName
}: DataGridMultiTagCellProps<TItem>) {
  const { renderTag, getItemLabel } = resolveRenderers({
    renderTag: renderTagProp,
    getItemLabel: getItemLabelProp
  })

  if (items.length === 0) {
    return fallback != null ? (
      // w-full: .ag-cell is a flex container, so without an explicit width this
      // wrapper shrinks to its content and `maxVisible="auto"` could never
      // observe the column growing back.
      <DataGridCellContent
        verticalAlignment="middle"
        className={cn('min-w-0 w-full', className)}
      >
        {fallback}
      </DataGridCellContent>
    ) : null
  }

  const resolvedAriaLabel = ariaLabel ?? items.map(getItemLabel).join(', ')

  return (
    <DataGridCellContent
      verticalAlignment="middle"
      className={cn('min-w-0 w-full', className)}
    >
      {renderTagGroup({
        items,
        renderTag,
        ariaLabel: resolvedAriaLabel,
        className: tagGroupClassName,
        tagListClassName: cn(
          DEFAULT_VISIBLE_TAG_LIST_CLASS_NAME,
          tagListClassName
        ),
        maxVisible: resolveMaxVisible(maxVisible)
      })}
    </DataGridCellContent>
  )
}
