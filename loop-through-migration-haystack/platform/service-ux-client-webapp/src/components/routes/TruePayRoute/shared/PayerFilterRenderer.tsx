import { ContractPayerNameAndIcon } from '@/src/components/ui/ContractPayers/ContractPayerNameAndIcon'

/**
 * Factory function that creates a payer filter option renderer
 *
 * @returns A renderer function that accepts value and label parameters
 */
export function createPayerFilterOptionRenderer() {
  return (value: string): React.ReactNode => {
    return <ContractPayerNameAndIcon payerId={value} />
  }
}
