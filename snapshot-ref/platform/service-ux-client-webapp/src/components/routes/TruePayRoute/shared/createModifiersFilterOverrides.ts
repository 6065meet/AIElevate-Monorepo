import type { FilterUIConfig } from '@/src/components/ui/DataGrid'
import type { ContractModifierFilterKey } from '../ContractDetailsRoute/ContractModifiersRoute/schemas'
import { createPayerFilterOptionRenderer } from './PayerFilterRenderer'

/**
 * Creates type-safe filter UI overrides for contract modifiers
 * Provides custom rendering for filters that need special UI treatment
 *
 * @param store - Store instance with t method for translations
 * @returns Filter UI overrides configuration
 */
export function createModifiersFilterOverrides<
  TStore extends {
    t: (key: string, interpolations?: Record<string, unknown>) => string
  }
>(_store: TStore): Partial<Record<ContractModifierFilterKey, FilterUIConfig>> {
  return {
    payerId: {
      renderOption: createPayerFilterOptionRenderer(),
      renderLabel: (value: string, label: string) => label // Use the payer name for the active filter label
    }
  }
}
