import type { ComponentProps, ReactNode } from 'react'
import type { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import { BasicTag, BasicTagGroup } from '@/service-design-system'
import { ensureArray } from '@/service-design-system/lib/ensureArray'
import { isDefined } from '@/service-design-system/lib/predicates'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import DisplayValue from './DisplayValue'
import { StandardChargeCodeTypeRenderer } from './StandardChargeCodeTypeRenderer'

interface StandardChargeCodeTypesRendererProps {
  codeTypes:
    | ContractDomain.ContractCodeTypeEnum[]
    | ContractDomain.ContractCodeTypeEnum
    | undefined
    | null
  fallback?: ReactNode
  variant?: ComponentProps<typeof BasicTag>['variant']
  size?: ComponentProps<typeof BasicTag>['size']
  shape?: ComponentProps<typeof BasicTag>['shape']
  maxVisible?: number
}

export const StandardChargeCodeTypesRenderer = ({
  codeTypes,
  fallback = undefined,
  variant = 'light',
  size = 'micro',
  shape = 'pill',
  maxVisible
}: StandardChargeCodeTypesRendererProps) => {
  const { t } = useTypedI18n()
  const codeTypesArray = ensureArray(codeTypes)
  if (!codeTypesArray.length) return <DisplayValue fallback={fallback} />
  const visibleCodeTypes = isDefined(maxVisible)
    ? codeTypesArray.slice(0, maxVisible)
    : codeTypesArray
  const hiddenCount = isDefined(maxVisible)
    ? codeTypesArray.length - maxVisible
    : 0
  return (
    <div className="flex items-center h-full">
      <BasicTagGroup aria-label={t('common.labels.codeTypes')}>
        {visibleCodeTypes.map(codeType => (
          <BasicTag
            key={codeType}
            variant={variant}
            size={size}
            shape={shape}
            textValue={codeType}
          >
            <StandardChargeCodeTypeRenderer
              codeType={codeType}
              fallback={fallback}
            />
          </BasicTag>
        ))}
      </BasicTagGroup>
      {hiddenCount > 0 && (
        <span className="ml-1 text-sm font-medium leading-[150%]">
          +{hiddenCount}
        </span>
      )}
    </div>
  )
}
