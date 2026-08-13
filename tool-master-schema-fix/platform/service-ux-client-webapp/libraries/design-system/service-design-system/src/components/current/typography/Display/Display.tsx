import { cva, type VariantProps } from 'class-variance-authority'
import type React from 'react'
import { Heading as AriaHeading } from 'react-aria-components'
import { cn } from '@/service-design-system/lib/utils'
import { DisplaySelectors } from '@/service-design-system/selectors/components'
import { getTestIdKey } from '@/service-design-system/selectors/helpers/getTestIdKey'

export const DISPLAY_DEFAULTS = {
  level: 1,
  variant: 'large'
} as const

export const displayVariants = cva(
  [
    'scroll-m-20',
    'text-foreground',
    'tracking-tight',
    'font-semibold',
    '[font-family:var(--font-family-display)]'
  ],
  {
    variants: {
      variant: {
        large: '[font-size:var(--font-size-3xl)]',
        medium: '[font-size:var(--font-size-2xl)]',
        small: '[font-size:var(--font-size-xl)]',
        /* Figma display text styles (D1, node 6384:76241): d2 = 48px and
           d3 = 36px, weight 700, 100% line-height, tight negative tracking.
           Figma specs the display family as Satoshi; the app's display
           stack doesn't ship Satoshi (flagged to design), so these bind
           --font-family-display like every other variant. */
        d2: '[font-size:var(--font-size-2xl)] font-bold leading-none tracking-[-1.2px]',
        d3: '[font-size:var(--font-size-xl)] font-bold leading-none tracking-[-0.75px]'
      }
    },
    defaultVariants: {
      variant: DISPLAY_DEFAULTS.variant
    }
  }
)

type DisplayLevel = 1 | 2 | 3 | 4 | 5 | 6
type DisplayVariant = NonNullable<
  VariantProps<typeof displayVariants>['variant']
>

const DISPLAY_VARIANT_BY_LEVEL: Record<DisplayLevel, DisplayVariant> = {
  1: 'large',
  2: 'medium',
  3: 'small',
  4: 'small',
  5: 'small',
  6: 'small'
}

export interface DisplayProps
  extends React.HTMLAttributes<HTMLHeadingElement>,
    VariantProps<typeof displayVariants> {
  level?: DisplayLevel
  truncate?: boolean
  children: React.ReactNode
  testId?: string
  testIdKey?: string
}

export const Display = ({
  level = DISPLAY_DEFAULTS.level,
  variant,
  truncate = false,
  children,
  className,
  testId,
  testIdKey,
  ...props
}: DisplayProps) => {
  const variantToUse = variant ?? DISPLAY_VARIANT_BY_LEVEL[level]

  return (
    <AriaHeading
      data-testid={testId ?? DisplaySelectors.root}
      data-testid-key={getTestIdKey(testIdKey, props)}
      level={level}
      className={cn(
        displayVariants({ variant: variantToUse }),
        truncate && 'truncate',
        className
      )}
      {...props}
    >
      {children}
    </AriaHeading>
  )
}

Display.displayName = 'Display'
