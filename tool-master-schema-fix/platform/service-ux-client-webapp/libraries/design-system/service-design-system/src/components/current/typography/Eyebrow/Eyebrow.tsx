import { cva, type VariantProps } from 'class-variance-authority'
import type React from 'react'
import { cn } from '@/service-design-system/lib/utils'
import { EyebrowSelectors } from '@/service-design-system/selectors/components'
import { getTestIdKey } from '@/service-design-system/selectors/helpers/getTestIdKey'

export const EYEBROW_DEFAULTS = {
  variant: 'eyebrow-default'
} as const

export const eyebrowVariants = cva(
  [
    '[font-family:var(--font-family-body)]',
    '[color:var(--tokens-nav-text-sub)]',
    'font-semibold',
    'uppercase'
  ],
  {
    variants: {
      variant: {
        'eyebrow-default':
          '[font-size:var(--font-size-xxs)] [line-height:var(--font-line-height-xs)] tracking-[0.08em]'
      }
    },
    defaultVariants: {
      variant: EYEBROW_DEFAULTS.variant
    }
  }
)

export interface EyebrowProps
  extends React.HTMLAttributes<HTMLParagraphElement>,
    VariantProps<typeof eyebrowVariants> {
  children: React.ReactNode
  testId?: string
  testIdKey?: string
}

export const Eyebrow = ({
  variant = EYEBROW_DEFAULTS.variant,
  children,
  className,
  testId,
  testIdKey,
  ...props
}: EyebrowProps) => {
  return (
    <p
      data-testid={testId ?? EyebrowSelectors.root}
      data-testid-key={getTestIdKey(testIdKey, props)}
      className={cn(eyebrowVariants({ variant, className }))}
      {...props}
    >
      {children}
    </p>
  )
}

Eyebrow.displayName = 'Eyebrow'
