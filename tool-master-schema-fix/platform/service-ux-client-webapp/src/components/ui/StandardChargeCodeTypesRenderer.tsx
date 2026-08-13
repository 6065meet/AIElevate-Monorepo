import type { ComponentProps, ReactNode } from 'react'
import type { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import { BasicTag, DisplayValue } from '@/service-design-system'
import { ensureArray } from '@/service-design-system/lib/ensureArray'
import {
  DataGridMultiTagCell,
  type TagItem
} from '@/src/components/ui/DataGridMultiTagCell'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { StandardChargeCodeTypeRenderer } from './StandardChargeCodeTypeRenderer'

interface StandardChargeCodeTypesRendererProps {
  codeTypes:
    | ContractDomain.ContractCodeTypeEnum[]
    | ContractDomain.ContractCodeTypeEnum
    | undefined
    | null
  fallback?: ReactNode
  variant?: ComponentProps<typeof BasicTag>['variant']
}

export const StandardChargeCodeTypesRenderer = ({
  codeTypes,
  fallback = undefined,
  variant = 'light'
}: StandardChargeCodeTypesRendererProps) => {
  const { t } = useTypedI18n()
  const codeTypesArray = ensureArray(codeTypes)
  if (!codeTypesArray.length) return <DisplayValue fallback={fallback} />

  // Map to TagItem so the caller can pass items directly without render functions.
  // We keep a custom renderTag because the tag's children are a component
  // (StandardChargeCodeTypeRenderer) rather than the plain label string. The
  // item carries the strongly-typed code type so renderTag never re-parses it
  // from the string label.
  const items: (TagItem & {
    codeType: ContractDomain.ContractCodeTypeEnum
  })[] = codeTypesArray.map(codeType => ({
    label: codeType,
    codeType,
    variant
  }))

  return (
    <DataGridMultiTagCell
      items={items}
      renderTag={item => (
        <BasicTag
          variant={item.variant}
          size="micro"
          shape="pill"
          textValue={item.label}
        >
          <StandardChargeCodeTypeRenderer
            codeType={item.codeType}
            fallback={fallback}
          />
        </BasicTag>
      )}
      ariaLabel={t('common.labels.codeTypes')}
    />
  )
}
