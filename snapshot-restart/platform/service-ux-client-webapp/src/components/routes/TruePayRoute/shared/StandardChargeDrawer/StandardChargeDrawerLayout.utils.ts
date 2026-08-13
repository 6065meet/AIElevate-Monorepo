import type { StandardChargeDetailStore } from '@/src/stores/StandardChargeDetailStore'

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
 * Checks if the detail store has unsaved changes
 */
export function hasUnsavedChanges(
  detailStore: StandardChargeDetailStore
): boolean {
  if (!detailStore) return false

  // The store's hasUnsavedChanges handles all modes correctly
  return detailStore.hasUnsavedChanges
}

/**
 * Prompts the user to confirm discarding unsaved changes
 * @returns Promise<boolean> - true if user confirmed to discard, false if cancelled
 */
export async function promptForUnsavedChanges(
  detailStore: StandardChargeDetailStore,
  useBackLabel = false
): Promise<boolean> {
  if (!hasUnsavedChanges(detailStore)) {
    return true
  }

  const confirmed = await detailStore.ui.showConfirm(
    detailStore.t(TRANSLATION_KEYS.UNSAVED_CHANGES_MESSAGE),
    {
      title: detailStore.t(TRANSLATION_KEYS.UNSAVED_CHANGES_TITLE),
      confirmLabel: detailStore.t(TRANSLATION_KEYS.UNSAVED_CHANGES_DISCARD),
      cancelLabel: detailStore.t(
        useBackLabel ? TRANSLATION_KEYS.BACK : TRANSLATION_KEYS.CANCEL
      )
    }
  )
  return confirmed
}
