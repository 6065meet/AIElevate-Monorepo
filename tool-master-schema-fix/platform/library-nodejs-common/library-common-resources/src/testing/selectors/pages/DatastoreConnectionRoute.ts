/**
 * Datastore Connection Route Selectors
 * Selectors for the datastore connection configuration page
 */
export const DatastoreConnectionRouteSelectors = {
  /** Root container for the Datastore Connection route testid-key */
  containerKey: 'datastore-connection-route',

  /** Page content wrapper testid-key */
  pageContentKey: 'datastore-connection-route--page-content',

  /** Login Settings header testid-key */
  loginSettingsHeaderKey: 'datastore-connection-route--page-header',

  /** Page content body testid-key */
  pageContentBodyKey: 'datastore-connection-route--page-content-body',

  /** Onboarding step pager testid-key */
  onboardingStepPagerKey: 'datastore-connection-route--onboarding-step-pager',

  /** Configuration Form section */
  configurationForm: {
    /** Configuration form card container testid-key */
    cardKey: 'datastore-connection-route--configuration-form-card',

    /** Configuration form card content testid-key */
    cardContentKey:
      'datastore-connection-route--configuration-form-card-content',

    /** Alerts container testid-key */
    alertsKey: 'datastore-connection-route--configuration-form-alerts',

    /** Form title testid-key */
    titleKey: 'datastore-connection-route--configuration-form-title',

    /** Form description testid-key */
    descriptionKey:
      'datastore-connection-route--configuration-form-description',

    /** Host field container testid-key */
    hostContainerKey: 'datastore-connection-route--host-container',

    /** Host input field testid-key */
    hostInputKey: 'datastore-connection-route--host-input',

    /** Username field container testid-key */
    usernameContainerKey: 'datastore-connection-route--username-container',

    /** Username input field testid-key */
    usernameInputKey: 'datastore-connection-route--username-input',

    /** Password field container testid-key */
    passwordContainerKey: 'datastore-connection-route--password-container',

    /** Password input field testid-key */
    passwordInputKey: 'datastore-connection-route--password-input',

    /** Certificate field container testid-key */
    certificateContainerKey:
      'datastore-connection-route--certificate-container',

    /** Certificate textarea field testid-key */
    certificateInputKey: 'datastore-connection-route--certificate-input',

    /** Public IP tag group testid-key */
    publicIpGroupKey: 'datastore-connection-route--public-ip-group',

    /** Public IP tag testid-key */
    publicIpTagKey: 'datastore-connection-route--public-ip-tag',

    /** Test connection button testid-key */
    testConnectionButtonKey:
      'datastore-connection-route--test-connection-button',

    /** Edit button testid-key */
    editButtonKey: 'datastore-connection-route--edit-button',

    /** Loading animation testid-key */
    loadingAnimationKey: 'datastore-connection-route--loading-animation'
  },

  /** Reconnect Modal */
  reconnectModal: {
    /** Modal container testid-key */
    containerKey: 'datastore-connection-route--reconnect-modal',

    /** Modal title testid-key */
    titleKey: 'datastore-connection-route--reconnect-modal-title',

    /** Warning alert testid-key */
    warningAlertKey: 'datastore-connection-route--reconnect-modal-warning',

    /** Instructions text testid-key */
    instructionsKey: 'datastore-connection-route--reconnect-modal-instructions',

    /** Confirmation input field testid-key */
    confirmationInputKey:
      'datastore-connection-route--reconnect-modal-confirmation-input',

    /** Cancel button testid-key */
    cancelButtonKey: 'datastore-connection-route--reconnect-modal-cancel',

    /** Confirm button testid-key */
    confirmButtonKey: 'datastore-connection-route--reconnect-modal-confirm',

    /** Loading animation testid-key */
    loadingAnimationKey:
      'datastore-connection-route--reconnect-modal-loading-animation'
  }
} as const
