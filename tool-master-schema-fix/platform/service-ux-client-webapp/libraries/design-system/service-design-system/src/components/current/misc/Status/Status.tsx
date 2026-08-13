import { cn } from '@/service-design-system/lib/utils'
import { MiscSelectors } from '@/service-design-system/selectors/components'

export interface StatusProps {
  leftLabel?: React.ReactNode | string
  rightLabel?: React.ReactNode | string
  isEnabled: boolean
  className?: string
  testId?: string
  testIdKey?: string
}

const BASE_CLASSES = 'w-[16px] h-[16px] rounded-[20px]'
const STATUS_LABEL_CLASSES = 'text-[14px] font-semibold'

export const Status = ({
  leftLabel,
  rightLabel,
  isEnabled = true,
  className,
  testId,
  testIdKey,
  ...props
}: StatusProps) => {
  const enabledClassName = isEnabled
    ? 'bg-[var(--tokens-success-icon)] border-[2px] border-[var(--tokens-success-border)] enabled'
    : 'bg-[var(--tokens-disabled-disabled-text-icon)] disabled'

  return (
    <div
      data-testid={testId ?? MiscSelectors.status.container}
      data-testid-key={testIdKey}
      {...props}
      className={cn('flex items-center gap-[8px]', className)}
    >
      {leftLabel && (
        <span
          data-testid={MiscSelectors.status.label}
          data-testid-key={testIdKey}
          className={`${STATUS_LABEL_CLASSES}`}
        >
          {leftLabel}
        </span>
      )}
      <div>
        <div
          data-testid={MiscSelectors.status.icon}
          data-testid-key={testIdKey}
          className={`${BASE_CLASSES} ${enabledClassName}`}
          role="presentation"
          aria-hidden="true"
        />
      </div>
      {rightLabel && (
        <span
          data-testid={MiscSelectors.status.label}
          data-testid-key={testIdKey}
          className={`${STATUS_LABEL_CLASSES}`}
        >
          {rightLabel}
        </span>
      )}
    </div>
  )
}
