import type { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import { StandardChargeCodeTypeRenderer } from '@/src/components/ui/StandardChargeCodeTypeRenderer'

/**
 * Custom renderer for code type filter options
 * Displays the code type with its corresponding icon
 */
export function renderCodeTypeFilterOption(
  value: string,
  _label: string
): React.ReactNode {
  return (
    <StandardChargeCodeTypeRenderer
      codeType={value as ContractDomain.CodeTypeEnum}
      showIcon={true}
      iconSize={16}
    />
  )
}
