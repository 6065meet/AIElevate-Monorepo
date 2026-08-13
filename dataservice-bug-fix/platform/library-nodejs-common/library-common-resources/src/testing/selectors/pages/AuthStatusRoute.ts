export const AuthStatusRouteSelectors = {
  container: 'auth-status-route',
  skeleton: 'auth-status-skeleton',
  authCards: {
    container: 'auth-status-cards',
    cardKey: 'auth-status-card', // Used with data-testid-key (e.g., testIdKey='microsoft')
    titleKey: 'auth-status-card-title', // Used with data-testid-key (e.g., testIdKey='microsoft')
    protocolKey: 'auth-status-card-protocol', // Used with data-testid-key (e.g., testIdKey='microsoft')
    toggleKey: 'auth-status-card-toggle' // Used with data-testid-key (e.g., testIdKey='microsoft')
  },
  confirmDialog: {
    container: 'auth-method-confirm-dialog',
    title: 'auth-method-confirm-dialog-title',
    description: 'auth-method-confirm-dialog-description',
    cancelButton: 'auth-method-confirm-dialog-cancel',
    confirmButton: 'auth-method-confirm-dialog-confirm'
  }
} as const
