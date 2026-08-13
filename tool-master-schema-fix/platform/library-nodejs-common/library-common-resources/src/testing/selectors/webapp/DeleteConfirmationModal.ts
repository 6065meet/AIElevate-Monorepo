/**
 * Delete Confirmation Modal Selectors
 * Selectors for the reusable delete confirmation modal
 */

const DELETE_CONFIRMATION_MODAL_BASE = 'delete-confirmation-modal'

export const DeleteConfirmationModalSelectors = {
  /** Delete confirmation modal container (used as testIdKey prop) */
  containerKey: DELETE_CONFIRMATION_MODAL_BASE,
  /** Confirmation label text */
  confirmLabel: `${DELETE_CONFIRMATION_MODAL_BASE}-confirm-label`,
  /** Confirmation text input field (used as testIdKey prop) */
  confirmTextFieldKey: `${DELETE_CONFIRMATION_MODAL_BASE}-confirm-text-field`,
  /** Cancel button (used as testIdKey prop) */
  cancelButtonKey: `${DELETE_CONFIRMATION_MODAL_BASE}-cancel-button`,
  /** Confirm/Delete button (used as testIdKey prop) */
  confirmButtonKey: `${DELETE_CONFIRMATION_MODAL_BASE}-confirm-button`,
  /** Loading animation (used as testIdKey prop) */
  loadingKey: `${DELETE_CONFIRMATION_MODAL_BASE}-loading`,
  /** Delete confirmation error alert container (used as testIdKey prop) */
  errorAlertKey: `${DELETE_CONFIRMATION_MODAL_BASE}-error-alert`,
  /** Delete confirmation error alert title */
  errorTitle: `${DELETE_CONFIRMATION_MODAL_BASE}-error-title`,
  /** Delete confirmation error alert description */
  errorDescription: `${DELETE_CONFIRMATION_MODAL_BASE}-error-description`
} as const
