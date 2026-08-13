import { InfoIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import {
  ContextHelp,
  type ContextHelpProps
} from '@/src/components/ui/ContextHelp'
import { cn } from '@/src/libs/utils'

export interface InfoTooltipProps
  extends Omit<ContextHelpProps, 'children' | 'content'> {
  /** Tooltip content shown on hover/focus */
  content: ReactNode
  /** Icon rendered inside the trigger button; defaults to InfoIcon */
  icon?: ReactNode
  /** Accessible label for the trigger button; required because the icon is aria-hidden */
  ariaLabel: string
  /** Key for the tooltip overlay's data-testid-key; falls back to testIdKey if omitted */
  tooltipTestIdKey?: string
}

/**
 * Standalone icon-only info tooltip backed by ContextHelp.
 * Shows on hover, keyboard focus, and hides on blur — no click required.
 * Use this when you need just the icon trigger with no surrounding label text.
 * For a label + icon combo (e.g. form field labels), use TextAndInfoTooltip.
 */
export const InfoTooltip = ({
  content,
  icon = <InfoIcon size={16} aria-hidden />,
  className,
  ...contextHelpProps
}: InfoTooltipProps) => {
  return (
    <ContextHelp
      {...contextHelpProps}
      content={content}
      delay={contextHelpProps.delay ?? 0}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full text-current print:hidden',
        className
      )}
    >
      {icon}
    </ContextHelp>
  )
}
