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
      // Safe: the DataGrid filter API types option values as plain strings,
      // but the code-type filter's options are generated from the schema's
      // ContractCodeTypeEnum values, so the narrowing cannot be wrong here.
      // Widening the renderer prop to string would lose type safety at every
      // other call site.
      codeType={value as ContractDomain.ContractCodeTypeEnum}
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
      // Safe: same filter-option boundary as renderCodeTypeFilterOption above;
      // options come from the schema's methodology enum values.
      methodology={value as ContractDomain.ContractMethodologyEnum}
      showIcon={true}
      iconSize={16}
    />
  )
}

// Re-export the shared payer filter renderer factory for backward compatibility
export { createPayerFilterOptionRenderer } from '../../shared/PayerFilterRenderer'
