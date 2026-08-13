/**
 * Microsoft Route Selectors
 */
export const MicrosoftRouteSelectors = {
  /** Root container for the Microsoft route */
  container: 'microsoft-route',

  /** Page header (applies to container, title, and instructions) */
  pageHeader: 'microsoft-route--page-header',

  /** General section */
  general: {
    /** Sign-up toggle switch */
    signUpToggle: 'microsoft-route--sign-up-toggle',

    /** Auto login toggle switch */
    autoLoginToggle: 'microsoft-route--auto-login-toggle',

    /** Activate new account toggle switch */
    activateNewAccountToggle: 'microsoft-route--activate-new-account-toggle'
  },

  /** Configure Login section */
  configureLogin: {
    /** Grant Access and Validate button */
    grantAccessButton: 'microsoft-route--grant-access-button',

    /** Grant Access Modal */
    grantAccessModal: {
      /** Modal container */
      container: 'microsoft-route--grant-access-modal',

      /** Modal title */
      title: 'microsoft-route--grant-access-modal-title',

      /** Modal description */
      description: 'microsoft-route--grant-access-modal-description',

      /** Grant Access button (popup window) */
      grantAccessButton: 'microsoft-route--grant-access-modal-button',

      /** Access validated checkbox */
      confirmCheckbox: 'microsoft-route--grant-access-confirm-checkbox',

      /** Cancel button */
      cancelButton: 'microsoft-route--grant-access-cancel',

      /** Validate button */
      validateButton: 'microsoft-route--grant-access-validate'
    },

    /** Validation Failure Modal */
    validationFailureModal: {
      /** Modal container */
      container: 'microsoft-route--validation-failure-modal',

      /** Modal title */
      title: 'microsoft-route--validation-failure-modal-title',

      /** Modal description */
      description: 'microsoft-route--validation-failure-modal-description',

      /** Error details accordion */
      errorDetailsAccordion:
        'microsoft-route--validation-failure-error-details',

      /** Cancel button */
      cancelButton: 'microsoft-route--validation-failure-cancel',

      /** Try Again button */
      tryAgainButton: 'microsoft-route--validation-failure-try-again'
    }
  },

  /** Group-based Role Assignments section */
  roles: {
    /** Roles table */
    table: 'microsoft-route--roles-table',

    /** Group name input field (use with index: `${selector}-${index}`) */
    groupNameInput: 'microsoft-route--group-name-input',

    /** Role select dropdown (use with index: `${selector}-${index}`) */
    roleSelect: 'microsoft-route--role-select',

    /** Remove role button (use with index: `${selector}-${index}`) */
    removeButton: 'microsoft-route--remove-role-button',

    /** Add Group role button */
    addRoleButton: 'microsoft-route--add-role-button',

    /** Delete confirmation modal */
    deleteConfirmationModal: {
      /** Modal container */
      container: 'microsoft-route--delete-confirmation-modal',

      /** Modal title */
      title: 'microsoft-route--delete-confirmation-modal-title',

      /** Modal description */
      description: 'microsoft-route--delete-confirmation-modal-description',

      /** Cancel button */
      cancelButton: 'microsoft-route--delete-confirmation-cancel',

      /** Remove button */
      removeButton: 'microsoft-route--delete-confirmation-remove'
    }
  },

  /** Default Role section */
  defaultRole: {
    /** Default role select dropdown */
    roleSelect: 'microsoft-route--default-role-select'
  },

  /** Test ID keys for components that use testIdKey prop */
  keys: {
    /** Trusted domains link in the activate new account section */
    trustedDomainsLink: 'trusted-domains-link',

    /** User management link in the activate new account section */
    userManagementLink: 'user-management-link',

    /** Error details accordion item in validation failure modal */
    errorDetailsItem: 'error-details-item',

    /** Error details accordion trigger in validation failure modal */
    errorDetailsTrigger: 'error-details-trigger',

    /** Error details accordion content in validation failure modal */
    errorDetailsContent: 'error-details-content'
  }
} as const
