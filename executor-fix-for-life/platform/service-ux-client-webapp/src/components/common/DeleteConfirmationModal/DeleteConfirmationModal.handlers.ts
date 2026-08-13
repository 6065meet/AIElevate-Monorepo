import { action } from 'mobx'
import type { DeleteConfirmationStore } from '@/src/stores/DeleteConfirmationStore'

/**
 * Handler for closing the delete confirmation modal
 */
export const handleClose = (store: DeleteConfirmationStore) =>
  action(() => {
    store.close()
  })

/**
 * Handler for confirming the delete action
 * Triggers the store's confirmDelete method and handles errors
 */
export const handleConfirm = (store: DeleteConfirmationStore) =>
  action(async () => {
    await store.confirmDelete()
  })

/**
 * Handler for updating the confirmation text input
 */
export const handleConfirmTextChange = (store: DeleteConfirmationStore) =>
  action((value: string) => {
    store.setConfirmText(value)
  })

/**
 * Handler for keyboard events on the confirmation text field
 * Submits the form on Enter key if validation passes
 */
export const handleConfirmTextKeyDown = (store: DeleteConfirmationStore) =>
  action((e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !store.isConfirmButtonDisabled) {
      e.preventDefault()
      void handleConfirm(store)()
    }
  })
