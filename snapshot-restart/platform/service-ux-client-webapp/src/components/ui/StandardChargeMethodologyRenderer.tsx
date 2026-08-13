import type { ReactNode } from 'react'
import type { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import { StandardChargeMethodologyIcon } from './StandardChargeMethodologyIcon'

interface StandardChargeMethodologyRendererProps {
  methodology: ContractDomain.ContractMethodologyEnum | undefined | null
  fallback?: ReactNode
  showIcon?: boolean
  iconSize?: number
}

export const StandardChargeMethodologyRenderer = ({
  methodology,
  fallback = '-',
  showIcon = true,
  iconSize = 16
}: StandardChargeMethodologyRendererProps) => {
  if (!methodology) return fallback

  return (
    <span className="flex items-center gap-1.5">
      {showIcon && (
        <StandardChargeMethodologyIcon
          methodology={methodology}
          size={iconSize}
        />
      )}
      <span>{methodology}</span>
    </span>
  )
}
