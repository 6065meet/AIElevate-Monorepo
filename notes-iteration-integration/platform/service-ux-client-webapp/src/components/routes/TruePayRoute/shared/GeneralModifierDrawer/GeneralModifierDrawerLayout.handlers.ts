import { action } from 'mobx'
import type { NewContractModifierEntity } from '@/src/entities/NewContractModifierEntity'
import type { ContractModifiersStore } from '@/src/stores/ContractModifiersStore'
import { TRANSLATION_KEYS } from './GeneralModifierDrawerLayout.utils'

/**
 * Prompts the user to confirm discarding unsaved changes
 * @returns Promise<boolean> - true if user confirmed to discard, false if cancelled
 */
export async function promptForUnsavedChanges(
  modifierEntity: NewContractModifierEntity,
  store: ContractModifiersStore,
  useBackLabel = false
): Promise<boolean> {
  if (!modifierEntity.hasUnsavedChanges) {
    return true
  }

  const confirmed = await store.ui.showConfirm(
    store.t(TRANSLATION_KEYS.UNSAVED_CHANGES_MESSAGE),
    {
      title: store.t(TRANSLATION_KEYS.UNSAVED_CHANGES_TITLE),
      confirmLabel: store.t(TRANSLATION_KEYS.UNSAVED_CHANGES_DISCARD),
      cancelLabel: store.t(
        useBackLabel ? TRANSLATION_KEYS.BACK : TRANSLATION_KEYS.CANCEL
      )
    }
  )

  return confirmed
}

/**
 * Handler for closing the drawer
 * Prompts for unsaved changes before closing
 */
export const handleClose = action(
  async (
    modifierEntity: NewContractModifierEntity,
    store: ContractModifiersStore,
    onClose: () => void
  ): Promise<void> => {
    const shouldProceed = await promptForUnsavedChanges(modifierEntity, store)

    if (!shouldProceed) return

    onClose()
  }
)

/**
 * Handler for canceling the form
 * Prompts for unsaved changes before resetting
 */
export const handleCancel = action(
  async (
    modifierEntity: NewContractModifierEntity,
    store: ContractModifiersStore,
    onClose: () => void
  ): Promise<void> => {
    const shouldProceed = await promptForUnsavedChanges(
      modifierEntity,
      store,
      true // Use "Back" label for cancel button
    )

    if (!shouldProceed) return

    modifierEntity.reset()
    onClose()
  }
)
