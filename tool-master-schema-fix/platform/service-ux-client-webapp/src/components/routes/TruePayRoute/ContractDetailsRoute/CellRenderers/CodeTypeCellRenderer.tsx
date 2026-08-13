import type { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import { StandardChargeCodeTypesRenderer } from '@/src/components/ui/StandardChargeCodeTypesRenderer'

/**
 * Cell renderer for the Code Type column with tag
 */
export const CodeTypeCellRenderer = (params: {
  value: ContractDomain.ContractCodeTypeEnum
}) => {
  return <StandardChargeCodeTypesRenderer codeTypes={params.value} />
}
