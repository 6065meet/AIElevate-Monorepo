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
 * Handles dialog open-state changes from the underlying modal primitive.
 * This lets keyboard dismissal (Escape) reuse the normal close path.
 */
export const handleOpenChange = (store: DeleteConfirmationStore) =>
  action((isOpen: boolean) => {
    if (!isOpen && !store.isCancelButtonDisabled) {
      store.close()
    }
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
      return
    }

    if (e.key === 'Escape' && !store.isCancelButtonDisabled) {
      e.preventDefault()
      e.stopPropagation()
      handleClose(store)()
    }
  })
