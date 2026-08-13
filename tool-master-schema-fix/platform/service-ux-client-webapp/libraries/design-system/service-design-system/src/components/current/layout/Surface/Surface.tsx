import { cva, type VariantProps } from 'class-variance-authority'
import type React from 'react'
import { createElement } from 'react'
import { cn } from '@/service-design-system/lib/utils'
import { SurfaceSelectors } from '@/service-design-system/selectors/components/Surface'
import { getTestIdKey } from '@/service-design-system/selectors/helpers/getTestIdKey'

const SURFACE_CONTEXT_CLASSES = {
  page: '[--skeleton:var(--surface-page-skeleton)] [--skeleton-contrast:var(--surface-page-skeleton-contrast)]',
  card: '[--skeleton:var(--surface-card-skeleton)] [--skeleton-contrast:var(--surface-card-skeleton-contrast)]'
} as const

export type SurfaceVariant = keyof typeof SURFACE_CONTEXT_CLASSES

export function getSurfaceContextClasses(variant: SurfaceVariant): string {
  return SURFACE_CONTEXT_CLASSES[variant]
}

export const surfaceVariants = cva('', {
  variants: {
    variant: {
      // base/bg-page per the Claim Flow Figma frames (AI-14917): the content
      // area is off-white (neutral-50) in light with white cards on top, and
      // neutral-900 in dark with neutral-950 cards.
      page: cn('bg-[var(--tokens-base-bg-page)]', SURFACE_CONTEXT_CLASSES.page),
      card: cn('bg-[var(--surface-card)]', SURFACE_CONTEXT_CLASSES.card)
    }
  },
  defaultVariants: {
    variant: 'page'
  }
})

type SurfaceElement = keyof React.JSX.IntrinsicElements

type SurfaceOwnProps<C extends SurfaceElement> = VariantProps<
  typeof surfaceVariants
> & {
  component?: C
  testId?: string
  testIdKey?: string
}

export type SurfaceProps<C extends SurfaceElement = 'div'> =
  SurfaceOwnProps<C> &
    Omit<React.ComponentPropsWithRef<C>, keyof SurfaceOwnProps<C>>

export const Surface = <C extends SurfaceElement = 'div'>({
  component,
  variant = 'page',
  className,
  ref,
  testId,
  testIdKey,
  ...props
}: SurfaceProps<C>) => {
  const resolvedComponent = component ?? 'div'

  return createElement(resolvedComponent, {
    ...props,
    ref,
    'data-testid': testId ?? SurfaceSelectors.container,
    'data-testid-key': getTestIdKey(testIdKey, props) ?? undefined,
    'data-surface': variant,
    className: cn(surfaceVariants({ variant }), className)
  })
}

Surface.displayName = 'Surface'
