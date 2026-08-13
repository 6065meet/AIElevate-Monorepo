import { observer } from 'mobx-react-lite'
import { TestSelectors } from '@/library-common-resources/testing'

export interface FieldCounterProps {
  /** Current count value */
  current: number
  /** Maximum allowed value */
  max: number
  /** Unit label (e.g., 'Characters', 'Emails') */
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

export const FieldCounter = observer(function FieldCounter({
  current,
  max,
  unit,
  show = true,
  className = '',
  testId,
  testIdKey
}: FieldCounterProps) {
  if (!show) {
    return null
  }

  const getColorClass = () => {
    if (current > max) {
      return 'text-red-600'
    }
    if (current > max * 0.85) {
      return 'text-amber-600'
    }
    return 'text-gray-500 dark:text-gray-400'
  }

  return (
    <div
      className={`-mt-3 text-xs text-right ${getColorClass()} ${className}`}
      data-testid={testId ?? TestSelectors.webapp.FieldCounterSelectors.testId}
      data-testid-key={testIdKey}
    >
      {current}/{max} {unit}
    </div>
  )
})
