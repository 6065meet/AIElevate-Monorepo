import type { FilterUIConfig } from '@/src/components/ui/DataGrid'
import {
  renderCodeTypeFilterOption,
  renderMethodologyFilterOption
} from '../ContractDetailsRoute/ContractStandardChargesRoute/ContractChargesFilterRenderers'
import type { ContractChargeFilterKey } from '../ContractDetailsRoute/ContractStandardChargesRoute/schemas'
import { createContractFilterOptionRenderer } from './ContractFilterRenderer'
import { createPayerNameFilterOptionRenderer } from './PayerFilterRenderer'

/**
 * Creates type-safe filter UI overrides for standard charges
 * This is shared between AllStandardChargesRoute and ContractStandardChargesRoute
 * to ensure consistent filter behavior across both views
 *
 * @returns Filter UI overrides configuration
 */
export function createStandardChargesFilterOverrides(): Partial<
  Record<ContractChargeFilterKey, FilterUIConfig>
> {
  return {
    codeType: {
      renderOption: renderCodeTypeFilterOption
    },
    methodology: {
      renderOption: renderMethodologyFilterOption
    },
    description: {
      triggerLabelMaxWidth: '200px',
      popoverWidth: '400px'
    },
    payerName: {
      renderOption: createPayerNameFilterOptionRenderer(),
      // Value IS the payer name — return it directly as the active filter chip label
      renderLabel: (value: string) => value
    },
    contractId: {
      renderOption: createContractFilterOptionRenderer(),
      renderLabel: (_value: string, label: string) => label // Use the contract name for the active filter label
    }
  }
}
