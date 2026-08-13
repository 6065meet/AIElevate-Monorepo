import type { AllStandardChargesStore } from '@/src/stores/AllStandardChargesStore'
import type { ContractChargesStore } from '@/src/stores/ContractChargesStore'
import type { ShowConfirmFn } from '@/src/types/dialog'

/**
 * Translation key constants to avoid duplication
 */
export const TRANSLATION_KEYS = {
  UNSAVED_CHANGES_TITLE:
    'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.unsavedChanges.title',
  UNSAVED_CHANGES_MESSAGE:
    'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.unsavedChanges.message',
  UNSAVED_CHANGES_DISCARD:
    'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.unsavedChanges.discard',
  CANCEL: 'common.labels.cancel',
  BACK: 'common.labels.back'
} as const

/**
 * Checks if the charges store has unsaved changes
 */
export function hasUnsavedChanges(
  chargesStore: ContractChargesStore | AllStandardChargesStore | null
): boolean {
  if (!chargesStore) return false

  return (
    (chargesStore.isEditMode && chargesStore.hasUnsavedChanges) ||
    (chargesStore.isCreateMode && chargesStore.hasAnyValuesInCreateMode)
  )
}

/**
 * Prompts the user to confirm discarding unsaved changes
 * @returns Promise<boolean> - true if user confirmed to discard, false if cancelled
 */
export async function promptForUnsavedChanges(
  chargesStore: ContractChargesStore | AllStandardChargesStore,
  showConfirm: ShowConfirmFn,
  useBackLabel = false
): Promise<boolean> {
  if (!hasUnsavedChanges(chargesStore)) {
    return true
  }

  try {
    await showConfirm(
      chargesStore.t(TRANSLATION_KEYS.UNSAVED_CHANGES_MESSAGE),
      {
        title: chargesStore.t(TRANSLATION_KEYS.UNSAVED_CHANGES_TITLE),
        confirmLabel: chargesStore.t(TRANSLATION_KEYS.UNSAVED_CHANGES_DISCARD),
        cancelLabel: chargesStore.t(
          useBackLabel ? TRANSLATION_KEYS.BACK : TRANSLATION_KEYS.CANCEL
        )
      }
    )
    return true
  } catch {
    return false
  }
}
