import { spacing } from '@/service-design-system/lib/spacing'
import type {
  GridAlignItems,
  GridBreakpoint,
  GridColumns,
  GridJustifyContent,
  GridOffset,
  GridOrder,
  GridSpacing,
  GridWrap
} from './grid.types'
import { GRID_SPACING_VALUES } from './grid.types'

export const GRID_BREAKPOINT_PREFIX: Record<GridBreakpoint, string> = {
  xs: '',
  sm: 'sm:',
  md: 'md:',
  lg: 'lg:',
  xl: 'xl:',
  '2xl': '2xl:'
}

export const GRID_SPACING_VALUE_TO_CSS = Object.fromEntries(
  GRID_SPACING_VALUES.map(value => [value, spacing(value)])
) as Record<GridSpacing, string>

export const GRID_ITEM_SIZE_BASIS_CLASS =
  'basis-[calc((100%*var(--grid-item-size))/var(--grid-columns,12)-var(--grid-column-gap)*(1-var(--grid-item-size)/var(--grid-columns,12)))]'

export const GRID_ITEM_SIZE_MAX_WIDTH_CLASS =
  'max-w-[calc((100%*var(--grid-item-size))/var(--grid-columns,12)-var(--grid-column-gap)*(1-var(--grid-item-size)/var(--grid-columns,12)))]'

export const GRID_ITEM_OFFSET_MARGIN_CLASS =
  'ml-[calc((100%+var(--grid-column-gap))*var(--grid-item-offset)/var(--grid-columns,12))]'

export const GRID_ITEM_SIZE_AUTO_CLASSES = [
  'flex-[0_0_auto]',
  'basis-auto',
  'max-w-none'
] as const

export const GRID_ITEM_SIZE_GROW_CLASSES = [
  'flex-[1_1_0%]',
  'basis-0',
  'max-w-full'
] as const

export const GRID_WRAP_CLASS: Record<GridWrap, string> = {
  wrap: 'flex-wrap',
  nowrap: 'flex-nowrap',
  'wrap-reverse': 'flex-wrap-reverse'
}

export const GRID_JUSTIFY_CONTENT_CLASS: Record<GridJustifyContent, string> = {
  'flex-start': 'justify-start',
  center: 'justify-center',
  'flex-end': 'justify-end',
  'space-between': 'justify-between',
  'space-around': 'justify-around',
  'space-evenly': 'justify-evenly'
}

export const GRID_ALIGN_ITEMS_CLASS: Record<GridAlignItems, string> = {
  'flex-start': 'items-start',
  center: 'items-center',
  'flex-end': 'items-end',
  stretch: 'items-stretch',
  baseline: 'items-baseline'
}

export const GRID_ORDER_KEYWORD_CLASS = {
  first: 'order-first',
  last: 'order-last',
  none: 'order-none'
} as const

export const GRID_COLUMN_CLASS_VALUE: Record<GridColumns, string> = {
  1: '[--grid-columns:1]',
  2: '[--grid-columns:2]',
  3: '[--grid-columns:3]',
  4: '[--grid-columns:4]',
  5: '[--grid-columns:5]',
  6: '[--grid-columns:6]',
  7: '[--grid-columns:7]',
  8: '[--grid-columns:8]',
  9: '[--grid-columns:9]',
  10: '[--grid-columns:10]',
  11: '[--grid-columns:11]',
  12: '[--grid-columns:12]',
  13: '[--grid-columns:13]',
  14: '[--grid-columns:14]',
  15: '[--grid-columns:15]',
  16: '[--grid-columns:16]',
  17: '[--grid-columns:17]',
  18: '[--grid-columns:18]',
  19: '[--grid-columns:19]',
  20: '[--grid-columns:20]',
  21: '[--grid-columns:21]',
  22: '[--grid-columns:22]',
  23: '[--grid-columns:23]',
  24: '[--grid-columns:24]'
}

export const GRID_OFFSET_CLASS_VALUE: Record<
  Exclude<GridOffset, 'auto'>,
  string
> = {
  0: '[--grid-item-offset:0]',
  1: '[--grid-item-offset:1]',
  2: '[--grid-item-offset:2]',
  3: '[--grid-item-offset:3]',
  4: '[--grid-item-offset:4]',
  5: '[--grid-item-offset:5]',
  6: '[--grid-item-offset:6]',
  7: '[--grid-item-offset:7]',
  8: '[--grid-item-offset:8]',
  9: '[--grid-item-offset:9]',
  10: '[--grid-item-offset:10]',
  11: '[--grid-item-offset:11]',
  12: '[--grid-item-offset:12]',
  13: '[--grid-item-offset:13]',
  14: '[--grid-item-offset:14]',
  15: '[--grid-item-offset:15]',
  16: '[--grid-item-offset:16]',
  17: '[--grid-item-offset:17]',
  18: '[--grid-item-offset:18]',
  19: '[--grid-item-offset:19]',
  20: '[--grid-item-offset:20]',
  21: '[--grid-item-offset:21]',
  22: '[--grid-item-offset:22]',
  23: '[--grid-item-offset:23]',
  24: '[--grid-item-offset:24]'
}

export const GRID_ORDER_CLASS_VALUE: Record<
  Exclude<GridOrder, 'first' | 'last' | 'none'>,
  string
> = {
  0: 'order-[0]',
  1: 'order-[1]',
  2: 'order-[2]',
  3: 'order-[3]',
  4: 'order-[4]',
  5: 'order-[5]',
  6: 'order-[6]',
  7: 'order-[7]',
  8: 'order-[8]',
  9: 'order-[9]',
  10: 'order-[10]',
  11: 'order-[11]',
  12: 'order-[12]',
  13: 'order-[13]',
  14: 'order-[14]',
  15: 'order-[15]',
  16: 'order-[16]',
  17: 'order-[17]',
  18: 'order-[18]',
  19: 'order-[19]',
  20: 'order-[20]',
  21: 'order-[21]',
  22: 'order-[22]',
  23: 'order-[23]',
  24: 'order-[24]'
}
