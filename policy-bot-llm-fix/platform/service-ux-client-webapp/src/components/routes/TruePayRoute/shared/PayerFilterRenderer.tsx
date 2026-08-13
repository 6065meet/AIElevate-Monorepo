import { ContractPayerNameAndIcon } from '@/src/components/ui/ContractPayers/ContractPayerNameAndIcon'
import { PayerEntity } from '@/src/entities/PayerEntity'

/**
 * Shared custom renderer for payer filter options across all TruePay tables
 * Displays the payer name with its corresponding icon
 * Used by: Contracts, Contract Provisions, Contract Modifiers, and Contract Standard Charges tables
 *
 * @param value - The payer ID
 * @param label - The payer name
 * @returns React component displaying payer with icon
 */
export function renderPayerFilterOption(
  value: string,
  label: string
): React.ReactNode {
  // Create a PayerEntity from the raw data
  const payer = new PayerEntity({
    payer_id: value,
    payer_name: label
  })
  return <ContractPayerNameAndIcon payer={payer} />
}
