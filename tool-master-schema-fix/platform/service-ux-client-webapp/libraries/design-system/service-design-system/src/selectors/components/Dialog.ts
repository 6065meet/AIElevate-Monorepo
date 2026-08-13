/**
 * Dialog Component Selectors
 */
export const DialogSelectors = {
  overlay: 'dialog--overlay',
  container: 'dialog--container',
  header: 'dialog--header',
  title: 'dialog--title',
  content: 'dialog--content',
  footer: 'dialog--footer',
  closeButton: 'dialog--close-button',
  triggerButton: 'dialog--trigger-button',
  alertDialog: {
    container: 'alert-dialog--container',
    title: 'alert-dialog--title',
    description: 'alert-dialog--description',
    cancelButton: 'alert-dialog--cancel-button',
    actionButton: 'alert-dialog--action-button'
  },
  confirmDialog: {
    container: 'confirm-dialog--container',
    title: 'confirm-dialog--title',
    description: 'confirm-dialog--description',
    cancelButton: 'confirm-dialog--cancel-button',
    confirmButton: 'confirm-dialog--confirm-button'
  }
} as const
