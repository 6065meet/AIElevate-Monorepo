import type React from 'react'
import { BoxSelectors } from '@/service-design-system/selectors/components'
import { getTestIdKey } from '@/service-design-system/selectors/helpers/getTestIdKey'

type BoxOwnProps<C extends React.ElementType> = {
  /** Root element override. */
  component?: C

  /** Override default data-testid selector. */
  testId?: string

  /** Set data-testid-key attribute. */
  testIdKey?: string
}

export type BoxProps<C extends React.ElementType = 'div'> = BoxOwnProps<C> &
  Omit<React.ComponentPropsWithoutRef<C>, keyof BoxOwnProps<C>>

/**
 * MUI-style unstyled layout primitive.
 *
 * - Renders a `div` by default
 * - Use `component` to render a different element
 * - Use `className` for styling
 */
export const Box = <C extends React.ElementType = 'div'>({
  component,
  testId,
  testIdKey,
  ...props
}: BoxProps<C>) => {
  const Component = (component ?? 'div') as React.ElementType

  return (
    <Component
      data-testid={testId ?? BoxSelectors.root}
      data-testid-key={getTestIdKey(testIdKey, props) ?? undefined}
      {...props}
    />
  )
}

Box.displayName = 'Box'
