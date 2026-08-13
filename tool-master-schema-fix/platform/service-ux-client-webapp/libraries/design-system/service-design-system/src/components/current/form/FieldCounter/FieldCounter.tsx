import { cn } from '@/service-design-system/lib/utils'
import { FieldCounterSelectors } from '@/service-design-system/selectors/components'

export interface FieldCounterProps {
  /** Current count value */
  current: number
  /** Maximum allowed value */
  max: number
  /** Unit label rendered after the count (e.g., 'Characters', 'Emails') */
  unit: string
  /** Whether to show the counter (e.g., hide when there are validation errors) */
  show?: boolean
  /** Additional CSS classes */
  className?: string
  /** Optional testId override */
  testId?: string
  /** Optional testIdKey for data-testid-key attribute */
  testIdKey?: string
}

/**
 * Character/unit counter helper for form fields, e.g. "120/500 Characters".
 * Turns warn-colored above 85% of `max` and error-colored above `max`.
 */
export function FieldCounter({
  current,
  max,
  unit,
  show = true,
  className,
  testId,
  testIdKey
}: FieldCounterProps) {
  if (!show) {
    return null
  }

  const colorClass =
    current > max
      ? 'text-token-error-text'
      : current > max * 0.85
        ? 'text-token-warn-text'
        : 'text-gray-500 dark:text-gray-400'

  return (
    <div
      className={cn('-mt-3 text-xs text-right', colorClass, className)}
      data-testid={testId ?? FieldCounterSelectors.container}
      data-testid-key={testIdKey}
    >
      {current}/{max} {unit}
    </div>
  )
}
