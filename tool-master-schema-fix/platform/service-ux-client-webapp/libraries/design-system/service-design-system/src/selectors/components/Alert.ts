/**
 * Alert Component Selectors
 */
export const AlertSelectors = {
  container: 'alert--container',
  icon: 'alert--icon',
  header: 'alert--header',
  description: 'alert--description',
  content: 'alert--content',
  dismissButton: 'alert--dismiss-button',
  dismissButtonKey: 'alert--dismiss-button-key',
  variants: {
    warn: 'alert--variant-warn',
    error: 'alert--variant-error',
    success: 'alert--variant-success',
    default: 'alert--variant-default',
    primary: 'alert--variant-primary',
    borderless: 'alert--variant-borderless'
  }
} as const
