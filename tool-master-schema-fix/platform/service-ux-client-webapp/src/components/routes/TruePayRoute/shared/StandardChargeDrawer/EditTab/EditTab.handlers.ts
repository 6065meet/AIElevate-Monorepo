import { action } from 'mobx'
import type { StandardChargeDetailStore } from '@/src/stores/StandardChargeDetailStore'
import type { ContractChargeEditFormData } from '@/src/stores/StandardChargeDetailStore.types'

/**
 * Handler to update a field in the edit form
 */
export const handleUpdateField = (detailStore: StandardChargeDetailStore) =>
  action(
    (
      field: keyof ContractChargeEditFormData,
      value: string | number | null
    ) => {
      detailStore.updateFormField(field, String(value ?? ''))
      // Clear validation for this field when it's updated
      detailStore.clearFieldValidation(field)
    }
  )
