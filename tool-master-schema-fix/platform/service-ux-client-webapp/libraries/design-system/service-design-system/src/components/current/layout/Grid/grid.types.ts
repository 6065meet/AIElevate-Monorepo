export const GRID_BREAKPOINTS = ['xs', 'sm', 'md', 'lg', 'xl', '2xl'] as const

export type GridBreakpoint = (typeof GRID_BREAKPOINTS)[number]

export type ResponsiveValue<T> = T | Partial<Record<GridBreakpoint, T>>

export const GRID_COLUMN_VALUES = [
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22,
  23, 24
] as const

export type GridColumns = (typeof GRID_COLUMN_VALUES)[number]

export const GRID_OFFSET_VALUES = [
  0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21,
  22, 23, 24
] as const

export type GridOffset = (typeof GRID_OFFSET_VALUES)[number] | 'auto'

export const GRID_ORDER_VALUES = [
  0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21,
  22, 23, 24
] as const

export type GridOrder =
  | (typeof GRID_ORDER_VALUES)[number]
  | 'first'
  | 'last'
  | 'none'

export type GridSize = GridColumns | 'auto' | 'grow'

export const GRID_SPACING_VALUES = [0, 0.5, 1, 2, 3, 4, 8, 12] as const

export type GridSpacing = (typeof GRID_SPACING_VALUES)[number]

export type GridDirection = 'row' | 'row-reverse'

export type GridWrap = 'wrap' | 'nowrap' | 'wrap-reverse'

export type GridJustifyContent =
  | 'flex-start'
  | 'center'
  | 'flex-end'
  | 'space-between'
  | 'space-around'
  | 'space-evenly'

export type GridAlignItems =
  | 'flex-start'
  | 'center'
  | 'flex-end'
  | 'stretch'
  | 'baseline'
