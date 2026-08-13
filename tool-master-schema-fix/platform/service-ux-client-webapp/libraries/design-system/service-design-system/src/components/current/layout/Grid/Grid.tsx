import type React from 'react'
import { cn } from '@/service-design-system/lib/utils'
import { GridSelectors } from '@/service-design-system/selectors/components'
import { getTestIdKey } from '@/service-design-system/selectors/helpers/getTestIdKey'
import type {
  GridAlignItems,
  GridColumns,
  GridDirection,
  GridJustifyContent,
  GridOffset,
  GridOrder,
  GridSize,
  GridSpacing,
  GridWrap,
  ResponsiveValue
} from './grid.types'
import {
  GRID_ALIGN_ITEMS_CLASS,
  GRID_JUSTIFY_CONTENT_CLASS,
  GRID_WRAP_CLASS
} from './gridClassMaps'
import {
  getColumnGapClasses,
  getColumnsClasses,
  getOffsetClasses,
  getOrderClasses,
  getRowGapClasses,
  getSizeClasses
} from './gridClassUtils'

type GridOwnProps<C extends React.ElementType> = {
  /** Enables container behavior and layout controls. */
  container?: boolean

  /** Number of columns for container calculations (defaults to 12 via CSS fallback). */
  columns?: ResponsiveValue<GridColumns>

  /** Sets both row and column spacing. */
  spacing?: ResponsiveValue<GridSpacing>

  /** Sets only row spacing. Overrides spacing for rows when provided. */
  rowSpacing?: ResponsiveValue<GridSpacing>

  /** Sets only column spacing. Overrides spacing for columns when provided. */
  columnSpacing?: ResponsiveValue<GridSpacing>

  /** Item width behavior: numeric span, content-sized auto, or grow to fill space. */
  size?: ResponsiveValue<GridSize>

  /** Item left offset in columns, or auto to push to the far edge. */
  offset?: ResponsiveValue<GridOffset>

  /** Item order in the flex row. */
  order?: ResponsiveValue<GridOrder>

  /** Supported directions for grid rows. Column directions are intentionally excluded. */
  direction?: GridDirection

  /** Wrap behavior for container rows. */
  wrap?: GridWrap | boolean

  /** Horizontal distribution of items in container mode. */
  justifyContent?: GridJustifyContent

  /** Vertical alignment of items in container mode. */
  alignItems?: GridAlignItems

  /** Root element override. */
  component?: C

  /** Forces the grid root to span the full available width. */
  fullWidth?: boolean

  /** Override default data-testid selector. */
  testId?: string

  /** Set data-testid-key attribute. */
  testIdKey?: string
}

export type GridProps<C extends React.ElementType = 'div'> = GridOwnProps<C> &
  Omit<React.ComponentPropsWithoutRef<C>, keyof GridOwnProps<C>>

/**
 * MUI-style layout grid primitive.
 *
 * - A Grid can be an item by default
 * - Add `container` to enable layout behavior for child grid items
 * - Nested containers inherit columns and spacing via CSS variables unless overridden
 */
export const Grid = <C extends React.ElementType = 'div'>({
  children,
  className,
  container = false,
  columns,
  spacing,
  rowSpacing,
  columnSpacing,
  size,
  offset,
  order,
  direction = 'row',
  wrap = 'wrap',
  justifyContent,
  alignItems,
  fullWidth = false,
  component,
  testId,
  testIdKey,
  ...props
}: GridProps<C>) => {
  const Component = (component ?? 'div') as React.ElementType

  const resolvedWrap: GridWrap =
    typeof wrap === 'boolean' ? (wrap ? 'wrap' : 'nowrap') : wrap

  const resolvedRowSpacing = rowSpacing ?? spacing
  const resolvedColumnSpacing = columnSpacing ?? spacing

  return (
    <Component
      data-testid={
        testId ?? (container ? GridSelectors.container : GridSelectors.item)
      }
      data-testid-key={getTestIdKey(testIdKey, props) ?? undefined}
      className={cn(
        'min-w-0',
        fullWidth && 'w-full',
        container && [
          'flex',
          direction === 'row-reverse' ? 'flex-row-reverse' : 'flex-row',
          GRID_WRAP_CLASS[resolvedWrap],
          'gap-y-[var(--grid-row-gap,calc(2*var(--spacing-standard-8,0.5rem)))]',
          'gap-x-[var(--grid-column-gap,calc(2*var(--spacing-standard-8,0.5rem)))]',
          justifyContent
            ? GRID_JUSTIFY_CONTENT_CLASS[justifyContent]
            : undefined,
          alignItems ? GRID_ALIGN_ITEMS_CLASS[alignItems] : undefined,
          ...getColumnsClasses(columns),
          ...getRowGapClasses(resolvedRowSpacing),
          ...getColumnGapClasses(resolvedColumnSpacing)
        ],
        ...getSizeClasses(size),
        ...getOffsetClasses(offset),
        ...getOrderClasses(order),
        className
      )}
      {...props}
    >
      {children}
    </Component>
  )
}

Grid.displayName = 'Grid'
