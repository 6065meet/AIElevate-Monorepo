import type { ReactNode } from 'react'
import { InfoTooltip, type InfoTooltipProps } from './InfoTooltip'

export interface TextAndInfoTooltipProps {
  label: ReactNode
  tooltip: ReactNode
  className?: string
  testId?: string
  infoTooltipProps?: Omit<InfoTooltipProps, 'children'>
}

export const TextAndInfoTooltip = ({
  label,
  tooltip,
  className,
  testId,
  infoTooltipProps
}: TextAndInfoTooltipProps) => {
  return (
    <span
      className={`flex items-center gap-2 ${className || ''}`}
      data-testid={testId}
    >
      {label}
      <InfoTooltip {...infoTooltipProps}>{tooltip}</InfoTooltip>
    </span>
  )
}
