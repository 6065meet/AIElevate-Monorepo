import { TestSelectors } from '@/library-common-resources/testing'
import { ContractPayerNameAndIcon } from '@/src/components/ui/ContractPayers/ContractPayerNameAndIcon'

/**
 * Factory function that creates a payer filter option renderer for ID-based payer filters.
 * Renders the payer icon + name using the payers store.
 * Falls back to displaying the raw label when the payer is not found in the store
 * (e.g. when the filter options come from the distinct-values endpoint and the
 * payers store hasn't loaded or the ID has no matching entry).
 *
 * @returns A renderer function that accepts value (payer ID) and label parameters
 */
export function createPayerFilterOptionRenderer() {
  return (value: string, label: string): React.ReactNode => {
    return (
      <ContractPayerNameAndIcon
        payerId={value}
        payerName={label !== value ? label : undefined}
        testId={
          TestSelectors.webapp.DataGridSelectors.filters.payerOption
            .containerKey
        }
        testIdKey={value}
      />
    )
  }
}

/**
 * Factory function that creates a payer filter option renderer for name-based payer filters.
 * The filter value IS the payer name, so no store lookup is needed for display.
 * Used when the distinct-values endpoint returns payer_name strings rather than IDs.
 *
 * @returns A renderer function that accepts value (payer name) parameter
 */
export function createPayerNameFilterOptionRenderer() {
  return (value: string): React.ReactNode => {
    return (
      <ContractPayerNameAndIcon
        payerName={value}
        testId={
          TestSelectors.webapp.DataGridSelectors.filters.payerOption
            .containerKey
        }
        testIdKey={value}
      />
    )
  }
}
