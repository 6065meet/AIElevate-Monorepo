import { action } from 'mobx'
import type { ContractChargeEditFormData } from '@/src/stores/ContractChargeEditFormStore'
import type { ContractChargesStore } from '@/src/stores/ContractChargesStore'

/**
 * Handler to update a field in the edit form
 */
export const handleUpdateField = action(
  (chargesStore: ContractChargesStore) =>
    (
      field: keyof ContractChargeEditFormData,
      value: string | number | null
    ) => {
      chargesStore.updateEditFormField(field, String(value ?? ''))
      // Clear validation for this field when it's updated
      chargesStore.editFormStore.clearFieldValidation(field)
    }
)
