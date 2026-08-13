import type { ReactNode } from 'react'
import type { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import { DisplayValue } from '@/service-design-system'
import { ContextHelp } from './ContextHelp'
import { StandardChargeCodeTypeIcon } from './StandardChargeCodeTypeIcon'
import { DEFAULT_ICON_SIZE } from './StandardIcon'

interface StandardChargeCodeTypeRendererProps {
  codeType: ContractDomain.ContractCodeTypeEnum | undefined | null
  fallback?: ReactNode
  showIcon?: boolean
  iconSize?: number
  codeTypeClassName?: string
  showTooltip?: boolean // Note: does not apply for fallback scenario
  tooltipContent?: ReactNode // Note: does not apply for fallback scenario
}

export const StandardChargeCodeTypeRenderer = ({
  codeType,
  fallback = undefined,
  showIcon = true,
  iconSize = DEFAULT_ICON_SIZE,
  codeTypeClassName,
  showTooltip = false,
  tooltipContent = undefined
}: StandardChargeCodeTypeRendererProps) => {
  return (
    <DisplayValue
      value={codeType}
      fallback={fallback}
      render={codeType => (
        <ContextHelp
          isDisabled={!showTooltip}
          content={tooltipContent ?? codeType}
        >
          <span className="flex items-center gap-1.5">
            {showIcon && (
              <StandardChargeCodeTypeIcon codeType={codeType} size={iconSize} />
            )}
            <span className={codeTypeClassName}>{codeType}</span>
          </span>
        </ContextHelp>
      )}
    />
  )
}
