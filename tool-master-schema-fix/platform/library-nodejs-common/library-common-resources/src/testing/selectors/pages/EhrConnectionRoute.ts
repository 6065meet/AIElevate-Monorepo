export const EhrConnectionRouteSelectors = {
  container: 'ehr-connection-route',
  pageHeader: 'ehr-connection-route-page-header',
  dataGrid: 'ehr-connection-route-data-grid',
  loading: 'ehr-connection-route-loading-animation',
  createOrganizationButton: 'ehr-connection-route-create-organization-button',
  rowActionsMenuContainer: 'ehr-connection-route-row-actions-menu-container',
  rowActions: {
    ehrNoteToggle: 'ehr-connection-route-ehr-note-toggle-menu-item',
    edit: 'ehr-connection-route-edit-menu-item',
    testConnection: 'ehr-connection-route-test-connection-menu-item',
    testApiConnection: 'ehr-connection-route-test-api-connection-menu-item',
    testFileShareConnection:
      'ehr-connection-route-test-file-share-connection-menu-item',
    delete: 'ehr-connection-route-delete-menu-item'
  },
  /**
   * AG Grid column identifiers - these match the 'field' property in column definitions
   * and correspond to the col-id attribute in the DOM.
   */
  columns: {
    name: 'name',
    system: 'system',
    status: 'status',
    updatedAt: 'updatedAt',
    lastProcessedAt: 'lastProcessedAt',
    frequency: 'frequency',
    admins: 'admins',
    description: 'description',
    hostPort: 'hostPort',
    database: 'database',
    actions: 'actions'
  },
  /**
   * Edit/Create Organization Modal selectors
   */
  editOrganizationModal: {
    dialog: 'edit-organization-modal-dialog',
    loadingAnimation: 'edit-organization-modal-loading',
    drawerTitleKey: 'edit-organization-modal-drawer-title',
    steps: {
      container: 'edit-organization-modal-steps',
      indicator: 'edit-organization-modal-step-indicator'
    },
    create: {
      title: 'edit-organization-modal-create-title',
      description: 'edit-organization-modal-create-description',
      organizationErrorMessage: 'edit-organization-modal-organization-error',
      nameField: 'edit-organization-modal-name-field',
      descriptionField: 'edit-organization-modal-description-field',
      transferFrequencySelect:
        'edit-organization-modal-transfer-frequency-select',
      adminsSelect: 'edit-organization-modal-admins-select',
      ehrVendorSelect: 'edit-organization-modal-ehr-vendor-select'
    },
    connect: {
      connectFormTitle: 'edit-organization-modal-connect-form-title',
      description: 'edit-organization-modal-connect-description',
      domainField: 'edit-organization-modal-domain-field',
      portField: 'edit-organization-modal-port-field',
      databaseField: 'edit-organization-modal-database-field',
      usernameField: 'edit-organization-modal-username-field',
      passwordField: 'edit-organization-modal-password-field',
      testConnectionButton: 'edit-organization-modal-test-connection-button',
      editConnectionButton: 'edit-organization-modal-edit-connection-button',
      saveConnectionButton: 'edit-organization-modal-save-connection-button',
      connectionSuccessMessage: 'edit-organization-modal-connection-success',
      connectionSuccessEditKey:
        'edit-organization-modal-connection-success-edit',
      connectionErrorMessage: 'edit-organization-modal-connection-error',
      connectionErrorIcon: 'edit-organization-modal-connection-error-icon',
      connectionErrorTitle: 'edit-organization-modal-connection-error-title',
      connectionErrorDescription:
        'edit-organization-modal-connection-error-description',
      connectionErrorSupportLink:
        'edit-organization-modal-connection-error-support-link',
      advancedAccordion: 'edit-organization-modal-advanced-accordion',
      advancedAccordionTrigger:
        'edit-organization-modal-advanced-accordion-trigger',
      advancedAccordionContent:
        'edit-organization-modal-advanced-accordion-content'
    },
    /** Athena REST API connection step (Step 2 for api-based vendors) */
    apiConnect: {
      connectFormTitle: 'edit-organization-modal-api-connect-form-title',
      description: 'edit-organization-modal-api-connect-description',
      baseUrlField: 'edit-organization-modal-api-connect-base-url-field',
      /** OAuth2 client ID input field */
      clientIdField: 'edit-organization-modal-api-connect-client-id-field',
      /** OAuth2 client secret input field */
      clientSecretField:
        'edit-organization-modal-api-connect-client-secret-field',
      /** Show/hide toggle for the client secret value */
      clientSecretVisibilityToggle:
        'edit-organization-modal-api-connect-client-secret-visibility-toggle',
      /** Lock/unlock toggle for the client secret field in edit mode */
      clientSecretLockToggle:
        'edit-organization-modal-api-connect-client-secret-lock-toggle',
      connectionSuccessMessage:
        'edit-organization-modal-api-connect-connection-success',
      connectionSuccessEditKey:
        'edit-organization-modal-api-connect-connection-success-edit',
      connectionErrorMessage:
        'edit-organization-modal-api-connect-connection-error'
    },
    fileShare: {
      formTitle: 'edit-organization-modal-file-share-form-title',
      description: 'edit-organization-modal-file-share-description',
      smbPathField: 'edit-organization-modal-file-share-smb-path-field',
      usernameField: 'edit-organization-modal-file-share-username-field',
      passwordField: 'edit-organization-modal-file-share-password-field',
      connectionSuccessMessage:
        'edit-organization-modal-file-share-connection-success',
      connectionSuccessEditKey:
        'edit-organization-modal-file-share-connection-success-edit',
      connectionErrorMessage:
        'edit-organization-modal-file-share-connection-error'
    },
    confirm: {
      formTitle: 'edit-organization-modal-confirm-form-title',
      description: 'edit-organization-modal-confirm-description',
      summaryContainer: 'edit-organization-modal-summary-container',
      organizationName: 'edit-organization-modal-summary-name',
      organizationDescription: 'edit-organization-modal-summary-description',
      transferFrequency: 'edit-organization-modal-summary-frequency',
      assignedAdmins: 'edit-organization-modal-summary-admins',
      ehrVendor: 'edit-organization-modal-summary-ehr-vendor',
      hostPort: 'edit-organization-modal-summary-host-port',
      database: 'edit-organization-modal-summary-database',
      username: 'edit-organization-modal-summary-username'
    },
    buttons: {
      cancel: 'edit-organization-modal-cancel-button',
      back: 'edit-organization-modal-back-button',
      next: 'edit-organization-modal-next-button',
      completeSetup: 'edit-organization-modal-complete-setup-button',
      testConnection: 'edit-organization-modal-test-connection-button',
      tryAgain: 'edit-organization-modal-try-again-button',
      update: 'edit-organization-modal-update-button'
    },
    /**
     * Shared section heading and edit button within the Organization Summary
     * (used on both the confirm step and the edit drawer).
     */
    organizationSummary: {
      /** data-testid-key format for a section heading; token: {section} */
      sectionTitleKeyFormat: '{section}',
      /** data-testid-key format for a section Edit button; token: {section} */
      editButtonKeyFormat: 'edit-{section}',
      /** data-testid-key format for a section Cancel button; token: {section} */
      cancelButtonKeyFormat: 'cancel-{section}',
      /**
       * data-testid-key for the drawer footer Save/Test-and-Save button.
       * Fixed (not a {section} format) - the footer renders a single button
       * that submits every currently open section together, so it has one
       * identity regardless of how many sections are open at once.
       */
      saveButtonKey: 'save'
    }
  },
  /**
   * Delete Organization Modal selectors
   */
  deleteOrganizationModal: {
    dialog: 'delete-organization-modal-dialog',
    loadingAnimation: 'delete-organization-modal-loading',
    title: 'delete-organization-modal-title',
    description: 'delete-organization-modal-description',
    errorMessage: 'delete-organization-modal-error',
    confirmTextField: 'delete-organization-modal-confirm-text-field',
    buttons: {
      cancel: 'delete-organization-modal-cancel-button',
      next: 'delete-organization-modal-next-button',
      delete: 'delete-organization-modal-delete-button'
    }
  },
  /**
   * EHR Notes Toggle Modal selectors
   */
  ehrNotesModal: {
    dialog: 'ehr-notes-modal-dialog',
    title: 'ehr-notes-modal-title',
    description: 'ehr-notes-modal-description',
    buttons: {
      cancel: 'ehr-notes-modal-cancel-button',
      confirm: 'ehr-notes-modal-confirm-button'
    }
  }
} as const

/**
 * Type representing valid column field names for the EHR Connection grid.
 * This ensures type safety when defining columns.
 */
export type EhrConnectionColumnField =
  (typeof EhrConnectionRouteSelectors.columns)[keyof typeof EhrConnectionRouteSelectors.columns]
