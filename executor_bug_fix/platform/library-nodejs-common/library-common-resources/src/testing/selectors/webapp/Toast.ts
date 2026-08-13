/**
 * Toast Selectors
 * Selectors for toast notifications
 */

export const ToastSelectors = {
  /** Toast provider wrapper */
  provider: 'toast-provider',
  /** Individual toast container */
  container: 'toast',
  /** Toast title */
  title: 'toast-title',
  /** Toast description */
  description: 'toast-description',
  /** Toast close button */
  closeButton: 'toast-close-button'
} as const
