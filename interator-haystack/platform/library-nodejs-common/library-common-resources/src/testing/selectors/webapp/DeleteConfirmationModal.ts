/**
 * Delete Confirmation Modal Selectors
 * Selectors for the reusable delete confirmation modal
 */

export const DeleteConfirmationModalSelectors = {
  /** Delete confirmation modal container (used as testIdKey prop) */
  containerKey: 'delete-confirmation-modal',
  /** Modal title */
  title: 'delete-confirmation-modal-title',
  /** Confirmation label text */
  confirmLabel: 'delete-confirmation-modal-confirm-label',
  /** Confirmation text input field (used as testIdKey prop) */
  confirmTextFieldKey: 'delete-confirmation-modal-confirm-text-field',
  /** Cancel button (used as testIdKey prop) */
  cancelButtonKey: 'delete-confirmation-modal-cancel-button',
  /** Confirm/Delete button (used as testIdKey prop) */
  confirmButtonKey: 'delete-confirmation-modal-confirm-button',
  /** Loading animation (used as testIdKey prop) */
  loadingKey: 'delete-confirmation-modal-loading'
} as const
