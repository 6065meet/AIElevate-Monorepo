import type { ReactNode } from 'react'
import type { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import { StandardChargeCodeTypeIcon } from './StandardChargeCodeTypeIcon'

interface StandardChargeCodeTypeRendererProps {
  codeType: ContractDomain.ContractCodeTypeEnum | undefined | null
  fallback?: ReactNode
  showIcon?: boolean
  iconSize?: number
}

export const StandardChargeCodeTypeRenderer = ({
  codeType,
  fallback = '-',
  showIcon = true,
  iconSize = 16
}: StandardChargeCodeTypeRendererProps) => {
  if (!codeType) return fallback

  return (
    <span className="flex items-center gap-1.5">
      {showIcon && (
        <StandardChargeCodeTypeIcon codeType={codeType} size={iconSize} />
      )}
      <span>{codeType}</span>
    </span>
  )
}
