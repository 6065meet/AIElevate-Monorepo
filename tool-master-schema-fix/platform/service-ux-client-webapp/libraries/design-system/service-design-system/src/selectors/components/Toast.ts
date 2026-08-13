/**
 * Toast Component Selectors
 *
 * NOTE: These values must stay in sync with `ToastSelectors` in
 * library-common-resources (src/testing/selectors/webapp/Toast.ts), which the
 * e2e/QA suites consume. Do not change the values without updating both.
 */
export const ToastSelectors = {
  /** Toaster wrapper rendered into the portal container */
  provider: 'toast-provider',
  /** Individual toast container */
  container: 'toast',
  /** Toast title */
  title: 'toast-title',
  /** Toast description */
  description: 'toast-description',
  /** Toast close button */
  closeButton: 'toast-close-button',
  /**
   * Close (X) icon inside the close button. The value is inherited from the
   * webapp `StandardIcon` component the toast previously rendered, kept for
   * test parity.
   */
  closeIcon: 'standard-icon',
  /** LoadingSpinner composed into the `loading` variant */
  loadingAnimation: 'toast-loading-animation'
} as const
