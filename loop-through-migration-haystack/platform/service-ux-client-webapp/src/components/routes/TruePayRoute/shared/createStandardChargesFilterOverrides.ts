import type { FilterUIConfig } from '@/src/components/ui/DataGrid'
import type { PayersStore } from '@/src/stores/PayersStore'
import {
  renderCodeTypeFilterOption,
  renderMethodologyFilterOption
} from '../ContractDetailsRoute/ContractStandardChargesRoute/ContractChargesFilterRenderers'
import type { ContractChargeFilterKey } from '../ContractDetailsRoute/ContractStandardChargesRoute/schemas'
import { createPayerFilterOptionRenderer } from './PayerFilterRenderer'

/**
 * Creates type-safe filter UI overrides for standard charges
 * This is shared between AllStandardChargesRoute and ContractStandardChargesRoute
 * to ensure consistent filter behavior across both views
 *
 * @param store - Store instance with t method for translations
 * @param payersStore - PayersStore for looking up payer data
 * @returns Filter UI overrides configuration
 */
export function createStandardChargesFilterOverrides<
  TStore extends {
    t: (key: string, interpolations?: Record<string, unknown>) => string
  }
>(
  _store: TStore,
  _payersStore: PayersStore
): Partial<Record<ContractChargeFilterKey, FilterUIConfig>> {
  return {
    codeType: {
      renderOption: renderCodeTypeFilterOption
    },
    methodology: {
      renderOption: renderMethodologyFilterOption
    },
    payerId: {
      renderOption: createPayerFilterOptionRenderer(),
      renderLabel: (value: string, label: string) => label // Use the payer name for the active filter label
    }
  }
}
