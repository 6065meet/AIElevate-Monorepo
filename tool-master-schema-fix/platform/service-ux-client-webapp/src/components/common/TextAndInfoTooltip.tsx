import { InfoIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import {
  ContextHelp,
  type ContextHelpProps
} from '@/src/components/ui/ContextHelp'
import { cn } from '@/src/libs/utils'

export interface TextAndInfoTooltipProps {
  label: ReactNode
  tooltip: ReactNode
  className?: string
  testId?: string
  testIdKey?: string
  containerTestIdKey?: string
  infoTooltipProps?: Omit<ContextHelpProps, 'children' | 'content'> & {
    icon?: ReactNode
  }
}

export const TextAndInfoTooltip = ({
  label,
  tooltip,
  className,
  testId,
  testIdKey,
  containerTestIdKey,
  infoTooltipProps
}: TextAndInfoTooltipProps) => {
  const {
    icon = <InfoIcon size={18} aria-hidden />,
    className: infoButtonClassName,
    delay = 0,
    ariaLabel = typeof label === 'string' ? label : undefined,
    ...contextHelpProps
  } = infoTooltipProps ?? {}

  return (
    <span
      className={cn('inline-flex items-center gap-2', className)}
      data-testid={testId ?? TestSelectors.webapp.TextAndInfoTooltip.container}
      data-testid-key={containerTestIdKey}
    >
      {label}
      <ContextHelp
        {...contextHelpProps}
        content={tooltip}
        delay={delay}
        ariaLabel={ariaLabel}
        testIdKey={testIdKey}
        className={cn(
          'inline-flex shrink-0 items-center justify-center rounded-full text-current',
          infoButtonClassName
        )}
      >
        {icon}
      </ContextHelp>
    </span>
  )
}
