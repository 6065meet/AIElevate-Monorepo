import type React from 'react'
import { displayVariants } from '@/service-design-system/components/current/typography/Display'
import { cn } from '@/service-design-system/lib/utils'
import { MetricValueSelectors } from '@/service-design-system/selectors/components'
import { getTestIdKey } from '@/service-design-system/selectors/helpers/getTestIdKey'

export interface MetricValueProps
  extends React.HTMLAttributes<HTMLSpanElement> {
  /**
   * Figma display text style carrying the number: `d2` (48px, default) or
   * `d3` (36px). Both are weight 700 with 100% line-height and tight
   * tracking, per the KPI/metric spec (D1, Figma node 6384:76241).
   */
  size?: 'd2' | 'd3'
  children: React.ReactNode
  testId?: string
  testIdKey?: string
}

/**
 * A large numeric metric/KPI value (dashboard widgets, report stat cards).
 * Renders a span — metric values are data, not headings — with the design
 * system's display text style and tabular numerals so digits keep a stable
 * width as values change.
 */
export const MetricValue = ({
  size = 'd2',
  children,
  className,
  testId,
  testIdKey,
  ...props
}: MetricValueProps) => (
  <span
    data-testid={testId ?? MetricValueSelectors.root}
    data-testid-key={getTestIdKey(testIdKey, props)}
    className={cn(
      displayVariants({ variant: size }),
      'tabular-nums',
      className
    )}
    {...props}
  >
    {children}
  </span>
)

MetricValue.displayName = 'MetricValue'
