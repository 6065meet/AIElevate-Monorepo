import { cva, type VariantProps } from 'class-variance-authority'
import {
  Box,
  type BoxProps
} from '@/service-design-system/components/current/layout/Box'
import { cn } from '@/service-design-system/lib/utils'
import { DividerSelectors } from '@/service-design-system/selectors/components/Divider'

export const DIVIDER_DEFAULTS = {
  orientation: 'horizontal',
  variant: 'muted'
} as const

export const dividerVariants = cva(
  'm-0 shrink-0 bg-[var(--tokens-base-border)]',
  {
    variants: {
      orientation: {
        horizontal: 'h-px w-full',
        vertical: 'h-full w-px self-stretch'
      },
      variant: {
        muted: ''
      }
    },
    defaultVariants: {
      orientation: DIVIDER_DEFAULTS.orientation,
      variant: DIVIDER_DEFAULTS.variant
    }
  }
)

type DividerOwnProps = VariantProps<typeof dividerVariants>

export interface DividerProps
  extends Omit<BoxProps<'div'>, 'component'>,
    DividerOwnProps {}

export const Divider = ({
  orientation,
  variant,
  className,
  testId,
  testIdKey,
  ...props
}: DividerProps) => {
  const resolvedOrientation = orientation ?? DIVIDER_DEFAULTS.orientation
  const resolvedVariant = variant ?? DIVIDER_DEFAULTS.variant

  return (
    <Box
      component="div"
      role="separator"
      aria-orientation={resolvedOrientation}
      data-testid={testId ?? DividerSelectors.root}
      data-testid-key={testIdKey}
      data-orientation={resolvedOrientation}
      data-variant={resolvedVariant}
      className={cn(
        dividerVariants({
          orientation: resolvedOrientation,
          variant: resolvedVariant
        }),
        className
      )}
      {...props}
    />
  )
}

Divider.displayName = 'Divider'
