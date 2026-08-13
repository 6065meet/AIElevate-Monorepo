/**
 * Microsoft Route Selectors
 */
export const MicrosoftRouteSelectors = {
  /** Root container for the Microsoft route testid-key */
  containerKey: 'microsoft-route',

  /** Login Settings header testid-key */
  loginSettingsHeaderKey: 'microsoft-route--page-header',

  /** General section */
  general: {
    /** General section container testid-key */
    sectionKey: 'microsoft-route--general-section',

    /** General section title testid-key */
    titleKey: 'microsoft-route--general-title',

    signUp: {
      /** Sign-Up container testid-key */
      containerKey: 'microsoft-route--sign-up-container',

      /** Sign-Up subsection title testid-key */
      titleKey: 'microsoft-route--sign-up-title',

      /** Sign-Up subsection description testid-key */
      descriptionKey: 'microsoft-route--sign-up-description',

      /** Sign-up toggle switch testid-key */
      toggleKey: 'microsoft-route--sign-up-toggle'
    },

    autoLogin: {
      /** Auto Login container testid-key */
      containerKey: 'microsoft-route--auto-login-container',

      /** Auto Login subsection title testid-key */
      titleKey: 'microsoft-route--auto-login-title',

      /** Auto Login subsection description testid-key */
      descriptionKey: 'microsoft-route--auto-login-description',

      /** Auto login toggle switch testid-key */
      toggleKey: 'microsoft-route--auto-login-toggle'
    },

    activateNewAccount: {
      /** Activate New Account container testid-key */
      containerKey: 'microsoft-route--activate-new-account-container',

      /** Activate New Account subsection title testid-key */
      titleKey: 'microsoft-route--activate-new-account-title',

      /** Activate New Account subsection description testid-key */
      descriptionKey: 'microsoft-route--activate-new-account-description',

      /** Activate new account toggle switch testid-key */
      toggleKey: 'microsoft-route--activate-new-account-toggle',

      /** Trusted domains link in the activate new account section testid-key */
      trustedDomainsLinkKey: 'trusted-domains-link',

      /** User management link in the activate new account section testid-key */
      userManagementLinkKey: 'user-management-link'
    }
  },

  /** Group-based Role Assignments section */
  roles: {
    /** Group-based Role Assignments section container testid-key */
    sectionKey: 'microsoft-route--roles-section',

    /** Group-based Role Assignments section title testid-key */
    titleKey: 'microsoft-route--roles-title',

    /** Group-based Role Assignments section description testid-key */
    descriptionKey: 'microsoft-route--roles-description',

    /** Group Name column header testid-key */
    groupNameColumnHeaderKey: 'microsoft-route--group-name-column-header',

    /** Role column header testid-key */
    roleColumnHeaderKey: 'microsoft-route--role-column-header',

    /** Roles table testid-key*/
    tableKey: 'microsoft-route--roles-table',

    /** Group name input field testid-key (use with profile id) */
    groupNameInputKeyFormat: 'microsoft-route--group-name-input-{profileId}',

    /** Role select dropdown testid-key (use with profile id) */
    roleSelectKeyFormat: 'microsoft-route--role-select-{profileId}',

    /** Remove role button testid-key (use with profile id) */
    removeButtonKeyFormat: 'microsoft-route--remove-role-button-{profileId}',

    /** Add Group role button testid-key */
    addRoleButtonKey: 'microsoft-route--add-role-button',

    /** Delete confirmation modal */
    deleteConfirmationModal: {
      /** Modal container testid-key */
      containerKey: 'microsoft-route--delete-confirmation-modal',

      /** Modal title */
      title: 'microsoft-route--delete-confirmation-modal-title',

      /** Modal description */
      description: 'microsoft-route--delete-confirmation-modal-description',

      /** Cancel button testid-key */
      cancelButtonKey: 'microsoft-route--delete-confirmation-cancel',

      /** Remove button testid-key */
      removeButtonKey: 'microsoft-route--delete-confirmation-remove'
    }
  },

  /** Default Role section */
  defaultRole: {
    /**  Default Role section title testid-key*/
    titleKey: 'microsoft-route--default-role-title',

    /**  Default Role section description testid-key */
    descriptionKey: 'microsoft-route--default-role-description',

    /** Default Role section container testid-key */
    sectionKey: 'microsoft-route--default-role-section',

    /** Default role select dropdown testid-key */
    roleSelectKey: 'microsoft-route--default-role-select'
  }
} as const
