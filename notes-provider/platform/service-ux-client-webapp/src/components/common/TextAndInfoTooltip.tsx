import type { ReactNode } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import { InfoTooltip, type InfoTooltipProps } from './InfoTooltip'

export interface TextAndInfoTooltipProps {
  label: ReactNode
  tooltip: ReactNode
  className?: string
  testId?: string
  testIdKey?: string
  infoTooltipProps?: Omit<InfoTooltipProps, 'children'>
}

export const TextAndInfoTooltip = ({
  label,
  tooltip,
  className,
  testId,
  testIdKey,
  infoTooltipProps
}: TextAndInfoTooltipProps) => {
  return (
    <span
      className={`flex items-center gap-2 ${className || ''}`}
      data-testid={testId ?? TestSelectors.webapp.TextAndInfoTooltip.container}
      data-testid-key={testIdKey}
    >
      {label}
      <InfoTooltip {...infoTooltipProps}>{tooltip}</InfoTooltip>
    </span>
  )
}
