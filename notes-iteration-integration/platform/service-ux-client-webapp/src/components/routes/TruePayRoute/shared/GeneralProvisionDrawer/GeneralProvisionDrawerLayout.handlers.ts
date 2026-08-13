import { action } from 'mobx'
import type { NewContractProvisionEntity } from '@/src/entities/NewContractProvisionEntity'
import type { ContractProvisionsStore } from '@/src/stores/ContractProvisionsStore'
import { TRANSLATION_KEYS } from './GeneralProvisionDrawerLayout.utils'

/**
 * Prompts the user to confirm discarding unsaved changes
 * @returns Promise<boolean> - true if user confirmed to discard, false if cancelled
 */
export async function promptForUnsavedChanges(
  provisionEntity: NewContractProvisionEntity,
  store: ContractProvisionsStore,
  useBackLabel = false
): Promise<boolean> {
  if (!provisionEntity.hasUnsavedChanges) {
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
    provisionEntity: NewContractProvisionEntity,
    store: ContractProvisionsStore,
    onClose: () => void
  ): Promise<void> => {
    const shouldProceed = await promptForUnsavedChanges(provisionEntity, store)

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
    provisionEntity: NewContractProvisionEntity,
    store: ContractProvisionsStore,
    onClose: () => void
  ): Promise<void> => {
    const shouldProceed = await promptForUnsavedChanges(
      provisionEntity,
      store,
      true // Use "Back" label for cancel button
    )

    if (!shouldProceed) return

    provisionEntity.reset()
    onClose()
  }
)
