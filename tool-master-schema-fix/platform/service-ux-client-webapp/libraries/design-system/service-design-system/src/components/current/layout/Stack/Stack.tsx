import type React from 'react'
import { Children, cloneElement, Fragment, isValidElement } from 'react'
import { spacing } from '@/service-design-system/lib'
import {
  type ResponsiveStyleVariables,
  resolveResponsiveMap,
  setResponsiveVariable
} from '@/service-design-system/lib/responsive'
import { cn } from '@/service-design-system/lib/utils'
import { StackSelectors } from '@/service-design-system/selectors/components'
import { getTestIdKey } from '@/service-design-system/selectors/helpers/getTestIdKey'
import {
  STACK_BREAKPOINTS,
  type StackAlignItems,
  type StackBreakpoint,
  type StackDirection,
  type StackResponsiveValue,
  type StackSpacing
} from './stack.types'

const NON_XS_BREAKPOINTS: Exclude<StackBreakpoint, 'xs'>[] = [
  'sm',
  'md',
  'lg',
  'xl',
  '2xl'
]

const STACK_DEFAULT_SPACING: StackSpacing = 2

const STACK_ALIGN_ITEMS_CLASS: Record<StackAlignItems, string> = {
  start: 'items-start',
  center: 'items-center',
  end: 'items-end',
  stretch: 'items-stretch',
  baseline: 'items-baseline'
}

type StackMarginSide = 'top' | 'right' | 'bottom' | 'left'

type StackDirectionalMargins = Record<StackMarginSide, string>

type StackOwnProps<C extends React.ElementType> = {
  /** The content of the component. */
  children?: React.ReactNode

  /** Defines the flex-direction style property. Defaults to column. */
  direction?: StackResponsiveValue<StackDirection>

  /** Defines the space between immediate children. Defaults to 2 (matches Grid). */
  spacing?: StackResponsiveValue<StackSpacing>

  /** Aligns children across the cross axis. */
  alignItems?: StackAlignItems

  /** Add an element between each child. */
  divider?: React.ReactNode

  /** If true, uses CSS flexbox gap instead of sibling margins. Defaults to true. */
  useFlexGap?: boolean

  /** Root element override. */
  component?: C

  /** Override default data-testid selector. */
  testId?: string

  /** Set data-testid-key attribute. */
  testIdKey?: string
}

export type StackProps<C extends React.ElementType = 'div'> = StackOwnProps<C> &
  Omit<React.ComponentPropsWithoutRef<C>, keyof StackOwnProps<C>>

function toSpacingCssValue(value: StackSpacing): string {
  if (typeof value === 'number') {
    return spacing(value)
  }

  return value
}

function getDirectionalMargins(
  direction: StackDirection,
  spacingValue: string
): StackDirectionalMargins {
  const zero = '0px'

  if (direction === 'row') {
    return {
      top: zero,
      right: zero,
      bottom: zero,
      left: spacingValue
    }
  }

  if (direction === 'row-reverse') {
    return {
      top: zero,
      right: spacingValue,
      bottom: zero,
      left: zero
    }
  }

  if (direction === 'column-reverse') {
    return {
      top: zero,
      right: zero,
      bottom: spacingValue,
      left: zero
    }
  }

  return {
    top: spacingValue,
    right: zero,
    bottom: zero,
    left: zero
  }
}

function intersperseChildren(
  children: React.ReactNode,
  separator: React.ReactNode
): React.ReactNode {
  const childrenArray = Children.toArray(children)
  const interspersedChildren: React.ReactNode[] = []
  let previousKey = 'node-start'

  for (const child of childrenArray) {
    const currentKey =
      isValidElement(child) && child.key !== null
        ? String(child.key)
        : `node-${interspersedChildren.length}`

    if (interspersedChildren.length > 0) {
      const separatorKey = `separator-after-${previousKey}`

      if (isValidElement(separator)) {
        interspersedChildren.push(
          cloneElement(separator, { key: separatorKey })
        )
      } else {
        interspersedChildren.push(
          <Fragment key={separatorKey}>{separator}</Fragment>
        )
      }
    }

    interspersedChildren.push(child)
    previousKey = currentKey
  }

  return interspersedChildren
}

/**
 * MUI-style one-dimensional layout primitive.
 *
 * - Defaults to a vertical column
 * - Defaults to spacing=2 to align with Grid
 * - Supports responsive direction and spacing values
 * - Supports optional dividers between direct children
 */
export const Stack = <C extends React.ElementType = 'div'>({
  children,
  className,
  direction = 'column',
  spacing = STACK_DEFAULT_SPACING,
  alignItems,
  divider,
  useFlexGap = true,
  component,
  style,
  testId,
  testIdKey,
  ...props
}: StackProps<C>) => {
  const Component = (component ?? 'div') as React.ElementType

  const directionValues = resolveResponsiveMap<StackDirection, StackBreakpoint>(
    direction,
    STACK_BREAKPOINTS,
    'column'
  )
  const spacingValues = resolveResponsiveMap<StackSpacing, StackBreakpoint>(
    spacing,
    STACK_BREAKPOINTS,
    STACK_DEFAULT_SPACING
  )

  const spacingCssValues = STACK_BREAKPOINTS.reduce(
    (accumulator, breakpoint) => {
      accumulator[breakpoint] = toSpacingCssValue(spacingValues[breakpoint])
      return accumulator
    },
    {} as Record<StackBreakpoint, string>
  )

  const stackStyleVars: ResponsiveStyleVariables = {}

  setResponsiveVariable(
    stackStyleVars,
    'stack-direction',
    directionValues,
    'xs',
    NON_XS_BREAKPOINTS,
    'column'
  )

  const alignItemsClassName =
    alignItems === undefined ? undefined : STACK_ALIGN_ITEMS_CLASS[alignItems]

  if (useFlexGap) {
    setResponsiveVariable(
      stackStyleVars,
      'stack-gap',
      spacingCssValues,
      'xs',
      NON_XS_BREAKPOINTS,
      '0px'
    )
  } else {
    const marginValuesByBreakpoint = STACK_BREAKPOINTS.reduce(
      (accumulator, breakpoint) => {
        accumulator[breakpoint] = getDirectionalMargins(
          directionValues[breakpoint],
          spacingCssValues[breakpoint]
        )

        return accumulator
      },
      {} as Record<StackBreakpoint, StackDirectionalMargins>
    )

    const marginTopValues = STACK_BREAKPOINTS.reduce(
      (accumulator, breakpoint) => {
        accumulator[breakpoint] = marginValuesByBreakpoint[breakpoint].top
        return accumulator
      },
      {} as Record<StackBreakpoint, string>
    )

    const marginRightValues = STACK_BREAKPOINTS.reduce(
      (accumulator, breakpoint) => {
        accumulator[breakpoint] = marginValuesByBreakpoint[breakpoint].right
        return accumulator
      },
      {} as Record<StackBreakpoint, string>
    )

    const marginBottomValues = STACK_BREAKPOINTS.reduce(
      (accumulator, breakpoint) => {
        accumulator[breakpoint] = marginValuesByBreakpoint[breakpoint].bottom
        return accumulator
      },
      {} as Record<StackBreakpoint, string>
    )

    const marginLeftValues = STACK_BREAKPOINTS.reduce(
      (accumulator, breakpoint) => {
        accumulator[breakpoint] = marginValuesByBreakpoint[breakpoint].left
        return accumulator
      },
      {} as Record<StackBreakpoint, string>
    )

    setResponsiveVariable(
      stackStyleVars,
      'stack-margin-top',
      marginTopValues,
      'xs',
      NON_XS_BREAKPOINTS,
      '0px'
    )
    setResponsiveVariable(
      stackStyleVars,
      'stack-margin-right',
      marginRightValues,
      'xs',
      NON_XS_BREAKPOINTS,
      '0px'
    )
    setResponsiveVariable(
      stackStyleVars,
      'stack-margin-bottom',
      marginBottomValues,
      'xs',
      NON_XS_BREAKPOINTS,
      '0px'
    )
    setResponsiveVariable(
      stackStyleVars,
      'stack-margin-left',
      marginLeftValues,
      'xs',
      NON_XS_BREAKPOINTS,
      '0px'
    )
  }

  const resolvedChildren = divider
    ? intersperseChildren(children, divider)
    : children

  const resolvedStyle =
    Object.keys(stackStyleVars).length > 0 || style
      ? { ...stackStyleVars, ...style }
      : undefined

  return (
    <Component
      data-testid={testId ?? StackSelectors.root}
      data-testid-key={getTestIdKey(testIdKey, props) ?? undefined}
      className={cn(
        'min-w-0 flex ailevate-stack',
        alignItemsClassName,
        useFlexGap
          ? 'ailevate-stack--use-flex-gap'
          : 'ailevate-stack--use-margins',
        className
      )}
      style={resolvedStyle}
      {...props}
    >
      {resolvedChildren}
    </Component>
  )
}

Stack.displayName = 'Stack'
