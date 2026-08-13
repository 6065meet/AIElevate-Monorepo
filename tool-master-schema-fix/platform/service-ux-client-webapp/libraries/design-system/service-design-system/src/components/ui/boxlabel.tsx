import { cn } from '@/service-design-system/lib/utils'
import { MiscSelectors } from '@/service-design-system/selectors/components'

export interface BoxLabelProps {
  iconBefore?: React.ReactNode
  iconAfter?: React.ReactNode
  label?: React.ReactNode | string
  className?: string
  /** Override the data-testid attribute with a specific value */
  testId?: string
  /** Override the data-testid-key attribute using a testIdKey */
  testIdKey?: string
}

const labelClass = 'border p-2 flex justify-center items-center'

export const BoxLabel = ({
  iconBefore,
  iconAfter,
  label,
  className,
  testId,
  testIdKey
}: BoxLabelProps) => {
  const thisLabelClassName = cn(labelClass, className)
  return (
    <div
      data-testid={testId ?? MiscSelectors.boxLabel.container}
      data-testid-key={testIdKey}
      className={thisLabelClassName}
    >
      {iconBefore && (
        <span 
          data-testid={MiscSelectors.boxLabel.iconBefore}
          data-testid-key={testIdKey}
        >
          {iconBefore}
        </span>
      )}
      {label && (
        <span 
          data-testid={MiscSelectors.boxLabel.label}
          data-testid-key={testIdKey}
        >
          {label}
        </span>
      )}
      {iconAfter && (
        <span 
          data-testid={MiscSelectors.boxLabel.iconAfter}
          data-testid-key={testIdKey}
        >
          {iconAfter}
        </span>
      )}
    </div>
  )
}
