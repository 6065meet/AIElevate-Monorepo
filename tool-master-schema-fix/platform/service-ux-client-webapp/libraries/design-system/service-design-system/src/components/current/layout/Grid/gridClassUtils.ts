import {
  GRID_BREAKPOINTS,
  type GridBreakpoint,
  type GridColumns,
  type GridOffset,
  type GridOrder,
  type GridSize,
  type GridSpacing,
  type ResponsiveValue
} from './grid.types'
import {
  GRID_BREAKPOINT_PREFIX,
  GRID_COLUMN_CLASS_VALUE,
  GRID_ITEM_OFFSET_MARGIN_CLASS,
  GRID_ITEM_SIZE_AUTO_CLASSES,
  GRID_ITEM_SIZE_BASIS_CLASS,
  GRID_ITEM_SIZE_GROW_CLASSES,
  GRID_ITEM_SIZE_MAX_WIDTH_CLASS,
  GRID_OFFSET_CLASS_VALUE,
  GRID_ORDER_CLASS_VALUE,
  GRID_ORDER_KEYWORD_CLASS,
  GRID_SPACING_VALUE_TO_CSS
} from './gridClassMaps'

function getPrefixedClass(
  breakpoint: GridBreakpoint,
  className: string
): string {
  return `${GRID_BREAKPOINT_PREFIX[breakpoint]}${className}`
}

/**
 * Builds an arbitrary CSS-variable utility class (e.g. `[--grid-row-gap:0.5rem]`)
 * from its parts. The bracket characters are concatenated rather than written as
 * a literal `[--grid-*:value]` template so Tailwind's content scanner does not
 * pick up the interpolated source as a malformed candidate class (which would
 * emit invalid CSS and break strict minifiers like lightningcss). The concrete
 * classes for every supported value are provided by GRID_CLASS_SAFELIST.
 */
function cssVariableClass(property: string, value: string): string {
  // biome-ignore lint/style/useTemplate: literal-bracket concatenation keeps this expression out of Tailwind's content scanner
  return '[' + property + ':' + value + ']'
}

function isResponsiveObject<T>(
  value: ResponsiveValue<T>
): value is Partial<Record<GridBreakpoint, T>> {
  if (typeof value !== 'object' || value === null) {
    return false
  }

  return !Array.isArray(value)
}

function getResponsiveClasses<T>(
  value: ResponsiveValue<T> | undefined,
  resolveClasses: (breakpoint: GridBreakpoint, input: T) => string[]
): string[] {
  if (value === undefined) {
    return []
  }

  if (!isResponsiveObject(value)) {
    return resolveClasses('xs', value)
  }

  const classes: string[] = []

  for (const breakpoint of GRID_BREAKPOINTS) {
    const breakpointValue = value[breakpoint]

    if (breakpointValue === undefined) {
      continue
    }

    classes.push(...resolveClasses(breakpoint, breakpointValue))
  }

  return classes
}

export function getColumnsClasses(
  columns: ResponsiveValue<GridColumns> | undefined
): string[] {
  return getResponsiveClasses(columns, (breakpoint, value) => [
    getPrefixedClass(breakpoint, GRID_COLUMN_CLASS_VALUE[value])
  ])
}

export function getRowGapClasses(
  spacing: ResponsiveValue<GridSpacing> | undefined
): string[] {
  return getResponsiveClasses(spacing, (breakpoint, value) => [
    getPrefixedClass(
      breakpoint,
      cssVariableClass('--grid-row-gap', GRID_SPACING_VALUE_TO_CSS[value])
    )
  ])
}

export function getColumnGapClasses(
  spacing: ResponsiveValue<GridSpacing> | undefined
): string[] {
  return getResponsiveClasses(spacing, (breakpoint, value) => [
    getPrefixedClass(
      breakpoint,
      cssVariableClass('--grid-column-gap', GRID_SPACING_VALUE_TO_CSS[value])
    )
  ])
}

export function getSizeClasses(
  size: ResponsiveValue<GridSize> | undefined
): string[] {
  return getResponsiveClasses(size, (breakpoint, value) => {
    if (value === 'auto') {
      return GRID_ITEM_SIZE_AUTO_CLASSES.map(className =>
        getPrefixedClass(breakpoint, className)
      )
    }

    if (value === 'grow') {
      return GRID_ITEM_SIZE_GROW_CLASSES.map(className =>
        getPrefixedClass(breakpoint, className)
      )
    }

    return [
      getPrefixedClass(breakpoint, 'flex-[0_0_auto]'),
      getPrefixedClass(
        breakpoint,
        cssVariableClass('--grid-item-size', `${value}`)
      ),
      getPrefixedClass(breakpoint, GRID_ITEM_SIZE_BASIS_CLASS),
      getPrefixedClass(breakpoint, GRID_ITEM_SIZE_MAX_WIDTH_CLASS)
    ]
  })
}

export function getOffsetClasses(
  offset: ResponsiveValue<GridOffset> | undefined
): string[] {
  return getResponsiveClasses(offset, (breakpoint, value) => {
    if (value === 'auto') {
      return [getPrefixedClass(breakpoint, 'ml-auto')]
    }

    if (value === 0) {
      return [getPrefixedClass(breakpoint, 'ml-0')]
    }

    return [
      getPrefixedClass(breakpoint, GRID_OFFSET_CLASS_VALUE[value]),
      getPrefixedClass(breakpoint, GRID_ITEM_OFFSET_MARGIN_CLASS)
    ]
  })
}

export function getOrderClasses(
  order: ResponsiveValue<GridOrder> | undefined
): string[] {
  return getResponsiveClasses(order, (breakpoint, value) => {
    if (value === 'first' || value === 'last' || value === 'none') {
      return [getPrefixedClass(breakpoint, GRID_ORDER_KEYWORD_CLASS[value])]
    }

    return [getPrefixedClass(breakpoint, GRID_ORDER_CLASS_VALUE[value])]
  })
}
