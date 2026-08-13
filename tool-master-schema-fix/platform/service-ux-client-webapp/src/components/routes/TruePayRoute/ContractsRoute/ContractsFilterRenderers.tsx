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
      // Safe: the DataGrid filter API types option values as plain strings,
      // but the status filter's options are generated from the schema's
      // ContractStatusEnum values, so the narrowing cannot be wrong here.
      // Widening the ContractStatus prop to string would lose type safety at
      // every other call site.
      status={value as ContractDomain.ContractStatusEnum}
      size="micro"
    />
  )
}
