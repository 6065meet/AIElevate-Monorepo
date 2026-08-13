import type React from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import { ContractNameDisplay } from '@/src/components/ui/ContractName'

/**
 * Factory function that creates a contract filter option renderer
 * Displays contract name in the filter dropdown options using an observer component
 * that fetches the contract data from ContractsStore
 *
 * @returns A renderer function that accepts value and label parameters
 */
export function createContractFilterOptionRenderer() {
  return (value: string): React.ReactNode => {
    return (
      <ContractNameDisplay
        contractId={value}
        data-testid={
          TestSelectors.webapp.DataGridSelectors.filters.contractOption
            .containerKey
        }
        data-testid-key={value}
      />
    )
  }
}
