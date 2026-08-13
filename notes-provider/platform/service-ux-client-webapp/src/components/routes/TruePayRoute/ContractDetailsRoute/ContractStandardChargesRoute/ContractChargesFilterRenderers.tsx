import type { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import { StandardChargeCodeTypeRenderer } from '@/src/components/ui/StandardChargeCodeTypeRenderer'
import { StandardChargeMethodologyRenderer } from '@/src/components/ui/StandardChargeMethodologyRenderer'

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
      codeType={value as ContractDomain.ContractCodeTypeEnum}
      showIcon={true}
      iconSize={16}
    />
  )
}

/**
 * Custom renderer for methodology filter options
 * Displays the methodology with its corresponding icon
 */
export function renderMethodologyFilterOption(
  value: string,
  _label: string
): React.ReactNode {
  return (
    <StandardChargeMethodologyRenderer
      methodology={value as ContractDomain.ContractMethodologyEnum}
      showIcon={true}
      iconSize={16}
    />
  )
}

// Re-export the shared payer filter renderer factory for backward compatibility
export { createPayerFilterOptionRenderer } from '../../shared/PayerFilterRenderer'
