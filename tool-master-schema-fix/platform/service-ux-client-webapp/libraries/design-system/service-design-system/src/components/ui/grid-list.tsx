import { GripHorizontal } from 'lucide-react'
import {
  Button as AriaButton,
  GridList as AriaGridList,
  GridListItem as AriaGridListItem,
  type GridListItemProps as AriaGridListItemProps,
  type GridListProps as AriaGridListProps,
  composeRenderProps
} from 'react-aria-components'
import { Checkbox } from '@/service-design-system/components/ui/checkbox'
import { cn } from '@/service-design-system/lib/utils'
import { GridListSelectors } from '@/service-design-system/selectors/components'

export function GridList<T extends object>({
  children,
  ...props
}: AriaGridListProps<T>) {
  return (
    <AriaGridList
      {...props}
      className={composeRenderProps(props.className, className =>
        cn(
          'jolly-GridList group flex flex-col gap-2 overflow-auto rounded-md border bg-popover p-1 text-popover-foreground shadow-md outline-none',
          /* Empty */
          'data-[empty]:p-6 data-[empty]:text-center data-[empty]:text-sm',
          className
        )
      )}
    >
      {children}
    </AriaGridList>
  )
}

export function GridListItem({
  children,
  className,
  testId,
  testIdKey,
  ...props
}: AriaGridListItemProps & { testId?: string; testIdKey?: string }) {
  const textValue = typeof children === 'string' ? children : undefined
  return (
    <AriaGridListItem
      data-testid={testId ?? GridListSelectors.item}
      data-testid-key={testIdKey ?? props.id}
      textValue={textValue}
      className={composeRenderProps(className, className =>
        cn(
          'jolly-GridListItem relative flex w-full cursor-default select-none items-center gap-3 rounded-sm px-2 py-1.5 text-sm outline-none',
          /* Disabled */
          'data-[disabled]:pointer-events-none data-[disabled]:opacity-50',
          /* Focus Visible */
          'data-[focus-visible]:z-10 data-[focus-visible]:outline-none data-[focus-visible]:ring-2 data-[focus-visible]:ring-ring data-[focus-visible]:ring-offset-2 data-[focus-visible]:ring-offset-background',
          /* Hovered/selected follow the hover-vs-selected convention
             (AI-14901 follow-up): neutral nav/hover-bg for hover, with
             nav/active-bg reserved for selection. The old legacy `accent`
             var read blueish (visible on the org picker's
             "Show all organizations" row). Hover is scoped to NON-selected
             items so a selected item keeps its active color under the
             cursor, like the sidebar menu and the grid columns panel. */
          '[&[data-hovered]:not([data-selected])]:bg-token-nav-hover-bg [&[data-hovered]:not([data-selected])]:text-token-base-text',
          /* Selected */
          'data-[selected]:bg-token-nav-active-bg data-[selected]:text-token-base-text',
          /* Selected + hovered: keep the active color but nudge it ~8%
             toward base/text — reads slightly deeper in light mode and
             slightly lifted in dark, so a selected item still acknowledges
             the cursor without switching to the neutral hover tier. */
          '[&[data-hovered][data-selected]]:bg-[color-mix(in_srgb,var(--tokens-nav-active-bg)_92%,var(--tokens-base-text)_8%)]',
          /* Dragging */
          'data-[dragging]:opacity-60',
          className
        )
      )}
      {...props}
    >
      {composeRenderProps(children, (children, renderProps) => (
        <span
          data-theme={renderProps.isSelected ? 'light' : undefined}
          className="contents"
        >
          {/* Add elements for drag and drop and selection. */}
          {renderProps.allowsDragging && (
            <AriaButton slot="drag">
              <GripHorizontal className="size-4" />
            </AriaButton>
          )}
          {renderProps.selectionMode === 'multiple' &&
            renderProps.selectionBehavior === 'toggle' && (
              <Checkbox slot="selection" />
            )}
          {children}
        </span>
      ))}
    </AriaGridListItem>
  )
}
