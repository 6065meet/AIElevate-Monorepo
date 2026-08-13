export const STACK_BREAKPOINTS = ['xs', 'sm', 'md', 'lg', 'xl', '2xl'] as const

export type StackBreakpoint = (typeof STACK_BREAKPOINTS)[number]

export type StackResponsiveValue<T> = T | Partial<Record<StackBreakpoint, T>>

export type StackDirection = 'row' | 'row-reverse' | 'column' | 'column-reverse'

export type StackAlignItems =
  | 'start'
  | 'center'
  | 'end'
  | 'stretch'
  | 'baseline'

export type StackSpacing = number | string
