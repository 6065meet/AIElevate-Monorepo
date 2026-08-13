import type { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import { ContractStatus } from './ContractStatus'

/**
 * Custom renderer for status filter options
 * Displays the status using the ContractStatus component
 */
export function renderStatusFilterOption(
  value: string,
  _label: string
): React.ReactNode {
  return (
    <ContractStatus
      status={value as ContractDomain.ContractStatusEnum}
      size="micro"
    />
  )
}
