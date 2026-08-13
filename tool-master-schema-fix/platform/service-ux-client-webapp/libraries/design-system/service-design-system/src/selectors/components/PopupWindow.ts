/**
 * PopupWindow Component Selectors
 */
export const PopupWindowSelectors = {
  /** Root container (full-screen gradient background) */
  container: 'popup-window',
  /** Title row (icon + heading) */
  title: 'popup-window--title',
  /** Error code line */
  errorCode: 'popup-window--error-code',
  /** Description text */
  description: 'popup-window--description',
  /** Close tab button */
  closeButton: 'popup-window--close-button'
} as const
