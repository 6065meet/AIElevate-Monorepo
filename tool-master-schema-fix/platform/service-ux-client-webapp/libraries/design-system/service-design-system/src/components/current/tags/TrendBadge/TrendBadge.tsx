import type { ReactNode } from 'react'
import { cn } from '@/service-design-system/lib/utils'
import { TrendBadgeSelectors } from '@/service-design-system/selectors/components'

export type TrendBadgeDirection = 'positive' | 'negative'

export interface TrendBadgeProps {
  /**
   * Whether the delta is styled as positive (success colors)
   * or negative (error colors)
   */
  direction: TrendBadgeDirection
  /** Composed label content, e.g. "$270 more (+5%)" */
  children: ReactNode
  /** Additional CSS classes for the badge container */
  className?: string
  /** Optional testId override for the badge container */
  testId?: string
  /** Optional testIdKey for data-testid-key attribute */
  testIdKey?: string
}

/**
 * Delta/trend badge: a small pill displaying a change vs. a previous period,
 * e.g. "$270 more (+5%)" or "4 fewer (-2%)". Positive deltas are styled with
 * success colors; negative deltas with error colors. Label composition
 * (formatting, i18n, emphasis) is owned by the caller via `children`.
 */
export function TrendBadge({
  direction,
  children,
  className,
  testId,
  testIdKey
}: TrendBadgeProps) {
  const isPositive = direction === 'positive'

  return (
    <span
      data-testid={testId ?? TrendBadgeSelectors.container}
      data-testid-key={testIdKey}
      className={cn(
        'inline-flex items-center rounded px-2 py-0.5',
        isPositive ? 'bg-token-success-bg' : 'bg-token-error-bg',
        className
      )}
    >
      <p
        className={cn(
          'text-xs font-medium',
          isPositive ? 'text-token-success-text' : 'text-token-error-text'
        )}
      >
        {children}
      </p>
    </span>
  )
}
