import type { ReactNode } from 'react'
import {
  BasicTag,
  BasicTagGroup,
  type BasicTagSize
} from '@/service-design-system'
import { cn } from '@/src/libs/utils'
import { ContextHelp } from './ContextHelp'
import { StandardIcon } from './StandardIcon'

interface ErrorStatusBadgeWithTooltipProps {
  label: string
  tooltipContent?: ReactNode
  tooltipAriaLabel?: string
  tooltipTestIdKey?: string
  size?: BasicTagSize
  className?: string
}

/**
 * Renders a red status pill and, when provided, shows an inline tooltip trigger icon.
 */
export function ErrorStatusBadgeWithTooltip({
  label,
  tooltipContent,
  tooltipAriaLabel,
  tooltipTestIdKey,
  size = 'micro',
  className
}: ErrorStatusBadgeWithTooltipProps) {
  const hasTooltip = Boolean(tooltipContent)
  const resolvedAriaLabel =
    tooltipAriaLabel ??
    (typeof tooltipContent === 'string' && tooltipContent.length > 0
      ? tooltipContent
      : label)

  return (
    <div className={cn('flex items-center h-full', className)}>
      <BasicTagGroup
        items={[{ id: 'error-status' }]}
        className="gap-0"
        aria-label={label}
      >
        {item => (
          <BasicTag
            key={item.id}
            textValue={label}
            variant="error"
            size={size}
            shape="pill"
          >
            <ContextHelp
              testIdKey={tooltipTestIdKey}
              ariaLabel={resolvedAriaLabel}
              content={tooltipContent}
              className="inline-flex items-center"
              isDisabled={!hasTooltip}
            >
              {/* Layout lives on our own span, not ContextHelp's trigger —
                  a disabled ContextHelp renders children bare, which
                  dropped the flex alignment and pushed the icon out of the
                  pill. The icon is part of the badge's appearance,
                  independent of whether an inline tooltip is attached
                  (grids attach the message to the cell instead). */}
              <span className="inline-flex items-center gap-1.5 leading-none">
                <span>{label}</span>
                <StandardIcon type="statusError" size={14} />
              </span>
            </ContextHelp>
          </BasicTag>
        )}
      </BasicTagGroup>
    </div>
  )
}
