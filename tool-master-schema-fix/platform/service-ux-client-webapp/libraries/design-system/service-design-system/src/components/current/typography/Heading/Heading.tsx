import { cva, type VariantProps } from 'class-variance-authority'
import type React from 'react'
import { Heading as AriaHeading } from 'react-aria-components'
import { cn } from '@/service-design-system/lib/utils'
import { TypographySelectors } from '@/service-design-system/selectors/components'
import { getTestIdKey } from '@/service-design-system/selectors/helpers/getTestIdKey'
export const HEADING_DEFAULTS = {
  level: 2,
  variant: 'h2'
} as const
const headingVariants = cva(
  ['scroll-m-20', 'text-foreground', 'tracking-tight', 'font-semibold'],
  {
    variants: {
      variant: {
        h1: 'text-5xl',
        h2: 'text-4xl',
        h3: 'text-3xl',
        h4: 'text-2xl',
        h5: 'text-xl',
        h6: 'text-lg'
      }
    },
    defaultVariants: {
      variant: HEADING_DEFAULTS.variant
    }
  }
)

export interface HeadingProps
  extends React.HTMLAttributes<HTMLHeadingElement>,
    VariantProps<typeof headingVariants> {
  level?: 1 | 2 | 3 | 4 | 5 | 6
  children: React.ReactNode
  testId?: string
  testIdKey?: string
}

/**
 * @deprecated Use Headline for new heading usage.
 */
export const Heading = ({
  level = HEADING_DEFAULTS.level,
  variant,
  children,
  className,
  testId,
  testIdKey,
  ...props
}: HeadingProps) => {
  // If variant isn't explicitly provided, default to the variant that matches the level
  const variantToUse = variant || (`h${level}` as const)

  // Use the appropriate heading element based on level
  return (
    <AriaHeading
      data-testid={testId ?? TypographySelectors.heading.root}
      data-testid-key={getTestIdKey(testIdKey, props)}
      level={level}
      className={cn(headingVariants({ variant: variantToUse, className }))}
      {...props}
    >
      {children}
    </AriaHeading>
  )
}

export { headingVariants }

Heading.displayName = 'Heading'
