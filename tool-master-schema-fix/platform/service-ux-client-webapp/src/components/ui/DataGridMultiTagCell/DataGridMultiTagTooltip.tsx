import type { ReactNode } from 'react'
import { TooltipSurface } from '@/service-design-system'
import { cn } from '@/src/libs/utils'
import {
  type GetItemLabelProp,
  type RenderTagProp,
  renderTagGroup,
  resolveRenderers
} from './multiTagShared'

export type { TagItem } from '@/src/types/tagItem'

const DEFAULT_TOOLTIP_TAG_GROUP_CLASS_NAME = 'max-w-[300px]'
const DEFAULT_TOOLTIP_TAG_LIST_CLASS_NAME = 'flex flex-wrap gap-2'

export type DataGridMultiTagTooltipProps<TItem> = {
  items: readonly TItem[]
  /** Tooltip-only tag renderer; defaults to `renderTag`, then the TagItem default. */
  renderTooltipTag?: (item: TItem) => ReactNode
  ariaLabel?: string
  className?: string
  tagListClassName?: string
} & GetItemLabelProp<TItem> &
  RenderTagProp<TItem>

/**
 * Full-list content for a multi-tag column's native ag-grid tooltip: every tag,
 * wrapping freely, on the design-system tooltip surface. Rendered through the
 * column's `tooltipComponent` (see {@link multiTagColumn}) so the same content
 * serves both the hover and keyboard-focus tooltips. Returns `null` for an empty
 * list so ag-grid shows no tooltip.
 */
export function DataGridMultiTagTooltip<TItem>({
  items,
  renderTag: renderTagProp,
  renderTooltipTag: renderTooltipTagProp,
  getItemLabel: getItemLabelProp,
  ariaLabel,
  className,
  tagListClassName
}: DataGridMultiTagTooltipProps<TItem>) {
  if (items.length === 0) {
    return null
  }

  const { renderTooltipTag, getItemLabel } = resolveRenderers({
    renderTag: renderTagProp,
    renderTooltipTag: renderTooltipTagProp,
    getItemLabel: getItemLabelProp
  })

  const resolvedAriaLabel = ariaLabel ?? items.map(getItemLabel).join(', ')

  return (
    <TooltipSurface className={cn('max-w-[300px] p-3', className)}>
      <div className="max-h-64 overflow-y-auto">
        {renderTagGroup({
          items,
          renderTag: renderTooltipTag,
          ariaLabel: resolvedAriaLabel,
          className: DEFAULT_TOOLTIP_TAG_GROUP_CLASS_NAME,
          tagListClassName: cn(
            DEFAULT_TOOLTIP_TAG_LIST_CLASS_NAME,
            tagListClassName
          )
        })}
      </div>
    </TooltipSurface>
  )
}
