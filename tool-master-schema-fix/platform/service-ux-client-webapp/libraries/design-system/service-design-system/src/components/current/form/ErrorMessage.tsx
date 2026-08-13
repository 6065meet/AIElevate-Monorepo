import { cn } from '@/service-design-system/lib/utils'
import { FieldSelectors } from '@/service-design-system/selectors/components'

export interface ErrorMessageProps
  extends React.HTMLAttributes<HTMLSpanElement> {
  isInvalid?: boolean
  /** Override the default data-testid selector */
  testId?: string
  /** Set the data-testid-key attribute */
  testIdKey?: string
}
export function ErrorMessage({
  className,
  isInvalid,
  testId,
  testIdKey,
  ...props
}: ErrorMessageProps) {
  if (!isInvalid || !props.children) return null
  return (
    <span
      data-testid={testId ?? FieldSelectors.error}
      data-testid-key={testIdKey}
      className={cn(
        'text-[0.8rem] font-medium text-control-error-message',
        className
      )}
      {...props}
    />
  )
}
