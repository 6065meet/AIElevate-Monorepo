import { action } from 'mobx'
import type { MutableRefObject } from 'react'
import type { NewContractProvisionEntity } from '@/src/entities/NewContractProvisionEntity'
import type { ContractProvisionsStore } from '@/src/stores/ContractProvisionsStore'
import type { RootStore } from '@/src/stores/RootStore'
import { focusOnFirstInvalidControl } from '@/src/utils/focusFieldValidation'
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

    // Reset entity to clear unsaved changes flag before navigation
    provisionEntity.reset()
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

    // Reset entity to clear unsaved changes flag before navigation
    provisionEntity.reset()
    onClose()
  }
)

/**
 * Handler for saving the provision (create or update)
 */
export const handleSave = action(
  async (
    provisionEntity: NewContractProvisionEntity,
    provisionsStore: ContractProvisionsStore,
    rootStore: RootStore,
    isEditMode: boolean,
    payerId: string,
    formId: string,
    isMountedRef: MutableRefObject<boolean>,
    setIsSaving: (value: boolean) => void,
    onClose: () => void
  ): Promise<void> => {
    // Validate payerId is loaded before allowing save
    if (!payerId) {
      rootStore.logger.warn('Attempted to save provision before payerId loaded')
      return
    }

    // Validate the form before attempting to save
    const isValid = provisionEntity.validateForm()
    if (!isValid) {
      // Focus the first invalid field - inline validation provides user feedback
      setTimeout(() => {
        focusOnFirstInvalidControl(`#${formId}`)
      }, 0)
      return
    }

    setIsSaving(true)
    try {
      if (isEditMode) {
        // Update existing provision
        await provisionsStore.updateProvision(provisionEntity)
      } else {
        // Create new provision
        await provisionsStore.createProvision(provisionEntity)
      }

      // Reset entity AFTER successful API call to clear unsaved changes flag
      // This prevents the navigation blocker from blocking our programmatic navigation
      provisionEntity.reset()

      // Navigate immediately after successful save, before grid refresh causes unmount
      // This matches the pattern used in StandardChargeDrawerLayout
      onClose()
    } catch (err) {
      // Error toast is already handled by the store
      rootStore.logger.error(
        isEditMode
          ? 'Failed to update provision:'
          : 'Failed to save provision:',
        err
      )
    } finally {
      // Only update state if component is still mounted
      if (isMountedRef.current) {
        setIsSaving(false)
      }
    }
  }
)
