import { cva, type VariantProps } from 'class-variance-authority'
import type React from 'react'
import { Heading as AriaHeading } from 'react-aria-components'
import { cn } from '@/service-design-system/lib/utils'
import { HeadlineSelectors } from '@/service-design-system/selectors/components'
import { getTestIdKey } from '@/service-design-system/selectors/helpers/getTestIdKey'

export const HEADLINE_DEFAULTS = {
  level: 2,
  variant: 'heading'
} as const

const headlineMdHeaderVariant =
  '[color:var(--tokens-base-text)] [font-family:var(--font-family-header)] [font-size:var(--font-size-md)] [line-height:var(--font-line-height-sm)] [letter-spacing:-0.00563rem]'

export const headlineVariants = cva(
  ['[font-style:normal]', '[font-weight:700]'],
  {
    variants: {
      variant: {
        heading:
          '[color:var(--tokens-base-text)] [font-family:var(--font-family-header)] [font-size:var(--font-size-lg)] [line-height:var(--font-line-height-md)] [letter-spacing:-0.009rem]',
        subheading: headlineMdHeaderVariant,
        cardTitle: headlineMdHeaderVariant,
        actionCardTitle:
          '[color:var(--tokens-base-text)] [font-family:var(--font-family-body)] [font-size:var(--font-size-md)] [line-height:var(--font-line-height-sm)] [letter-spacing:-0.00563rem]'
      }
    },
    defaultVariants: {
      variant: HEADLINE_DEFAULTS.variant
    }
  }
)

type HeadlineLevel = 1 | 2 | 3 | 4 | 5 | 6

export interface HeadlineProps
  extends React.HTMLAttributes<HTMLHeadingElement>,
    VariantProps<typeof headlineVariants> {
  level?: HeadlineLevel
  children: React.ReactNode
  testId?: string
  testIdKey?: string
}

export const Headline = ({
  level = HEADLINE_DEFAULTS.level,
  variant = HEADLINE_DEFAULTS.variant,
  children,
  className,
  testId,
  testIdKey,
  ...props
}: HeadlineProps) => {
  return (
    <AriaHeading
      level={level}
      data-testid={testId ?? HeadlineSelectors.root}
      data-testid-key={getTestIdKey(testIdKey, props)}
      className={cn(headlineVariants({ variant, className }))}
      {...props}
    >
      {children}
    </AriaHeading>
  )
}

Headline.displayName = 'Headline'
