/**
 * Authentication Page Selectors
 * Organized by sections and components within the authentication configuration page
 */
export const AuthenticationPage = {
  /**
   * Navigation and menu sections
   */
  navigation: {
    authenticationLink: 'a[href="/config/microsoft"]',
    authenticationLabel:
      'span.ailevate-button-label.overflow-hidden.text-ellipsis:contains("Authentication")',
    menuCollapsed: 'div > div > div > div:nth-child(2) svg.lucide-chevron-up',
    menuOpen: 'div > div > div > div:nth-child(2) svg.lucide-chevron-down',
    microsoftLink: 'span.ailevate-button-label:contains("Microsoft")',
    magicLink: 'a[href="/config/magiclink"]',
    statusLink: 'a[href="/config/status"]'
  },

  /**
   * Page headers and titles
   */
  headers: {
    microsoftPageTitle: 'div.pb-2 h1',
    microsoftAuthenticationText:
      'a[href="/config/microsoft"] > span.ailevate-button-label',
    statusHeader: 'div[data-testid="auth-route"] h1',
    statusSubTitle: 'p[data-testid="page-instructions"]',
    contentLabel: 'p[data-testid="page-instructions"]'
  },

  /**
   * Status and protocol information
   */
  status: {
    statusTab: 'strong:contains("Status")',
    statusText: (status: string) => `span:contains("${status}")`,
    protocolTab: 'strong:contains("Protocol")',
    protocolType: 'span.text-sm.font-medium',
    emailCard: (card: string) =>
      `[data-testid="auth-card-Email"] span:contains("${card}")`,
    microsoftCard: (card: string) =>
      `[data-testid="auth-card-Microsoft-EntraID"] span:contains("${card}")`
  },

  /**
   * Cards and sections
   */
  cards: {
    emailCard: 'span[data-testid="auth-card-Email"]',
    microsoftEntraIdCard: 'span[data-testid="auth-card-Microsoft-EntraID"]',
    cardLabel: (cardName: string) =>
      `div[data-testid="page-content-body"] h2:contains("${cardName}")`,
    optionGeneralCard: (option: string) =>
      `div[data-testid="page-content-row-header"] h3:contains("${option}")`
  },

  /**
   * Form controls and inputs
   */
  inputs: {
    searchTextbox: 'div.flex > input',
    groupNameTextbox: 'input[aria-label="Entra ID Group Name"]'
  },

  /**
   * Buttons
   */
  buttons: {
    saveButton: 'button[data-testid="button-save"]',
    signUpToggleButton: 'label[data-testid="switch-sign-up"]',
    autoLoginToggle: 'label[data-testid="switch-auto-login"]',
    trashIcon:
      'button[data-testid="button-routes.config.microsoft.roles.removerole"]',
    addGroupRoleButton: 'button[data-testid="button-add-role"]',
    removeRoleButton:
      'section[role="dialog"] button[data-variant="destructive"]',
    leaveAnywayButton:
      'button[data-testid="button--container"][data-testid-key="unsaved-changes-dialog-leave-button"]',
    backButton: 'section[role="dialog"] button[data-variant="outline"]',
    grantAccessAndValidateButton:
      'div[data-testid="page-content-row-header"] button[data-variant="default"]',
    validateButton: 'button[aria-label="Validate"]',
    dialogCancelButton: 'button[aria-label="Cancel"]',
    dialogDisableButton: '[data-testid="button-confirm-action"]',
    emailSwitch:
      '[data-testid="auth-cards"] div.flex:nth-child(2) div.ailevate-switch label',
    MicrosoftSwitch:
      '[data-testid="auth-cards"] div.justify-between:nth-child(1) div.ailevate-switch label'
  },

  /**
   * Dropdown and selection controls
   */
  dropdowns: {
    groupRoleButton:
      'table[aria-label="Microsoft EntraID Groups and Roles"] button[aria-label="Select role"]',
    selectGroupRole: (groupRole: string) =>
      `div[data-selection-mode="single"] > div > div:contains("${groupRole}")`
  },

  /**
   * Search and filter components
   */
  search: {
    searchTextbox: 'div.flex > input',
    searchedTab: 'ul.flex-col span',
    errorMessage: 'div.text-center.py-8'
  },

  /**
   * Messages and notifications
   */
  messages: {
    toastMessage: 'div[data-testid="toast-title"]',
    toastDescription: 'div[data-testid="toast-description"]',
    confirmationModalTitle: 'h2[slot="title"]',
    disableModalTitle: 'div.text-xl',
    removeGroupModalTitle: 'div.mb-5',
    removeGroupModalSubTitle: 'div.text-sm div:nth-child(2)',
    configureViaMSSubtitle:
      'section:nth-child(2) p[data-testid="section-subtitle"]',
    disableDialogSubstilte: 'div.text-sm div:nth-child(2)'
  },

  /**
   * Dialog components
   */
  dialogs: {
    grantAccessDialogTitle: 'section[role="dialog"] h2[slot="title"]',
    grantAccessCheckbox: 'section[role="dialog"] label > div'
  },

  /**
   * General elements
   */
  general: {
    bodyTag: 'body'
  }
} as const

export type AuthenticationPageSelectors = typeof AuthenticationPage
