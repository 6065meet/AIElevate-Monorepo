/**
 * EHR Connection Page Selectors
 * Organized by sections and components within the EHR connection page
 */
export const EhrConnectionPage = {
  /**
   * Navigation
   */
  navigation: {
    ehrConnectionSectionLink: 'a[href="/ehr-connection"]'
  },

  /**
   * Page headers and titles
   */
  headers: {
    ehrConnectionTitle: 'div[data-testid="page-content"] h1',
    pageInstructions: 'p[data-testid="page-instructions"]'
  },

  /**
   * Main action buttons
   */
  buttons: {
    createOrganizationButton:
      'button:has(span.ailevate-button-label:contains("Create Organization"))',
    cancelButton: 'button[aria-label="Cancel"]',
    nextButton: 'button[aria-label="Next"]',
    backButton: 'button[aria-label="Back"]',
    testConnectionButton: 'button[aria-label="Test Connection"]',
    completeSetupButton: 'button:contains("Complete Setup")',
    deleteOrganizationButton: 'button[aria-label="Delete Organization"]'
  },

  /**
   * Dialog components
   */
  dialogs: {
    createOrganizationDialog:
      'section[role="dialog"][aria-label="Create Organization"]',
    createOrganizationDialogTitle: 'div.text-2xl.font-semibold',
    createOrganizationDialogDescription:
      'div.text-2xl.font-semibold + .text-sm.mb-6',
    ehrDialog: 'section[role="dialog"][aria-label="Create Organization"]',
    deleteOrganizationDialog:
      'section[role="dialog"][aria-label="Delete Organization?"]',
    deleteOrganizationDialogNextButton: 'button[aria-label="Next"]',
    confirmDialog: 'div.text-2xl:contains("Confirm")'
  },

  /**
   * Form inputs - Organization Details
   */
  formInputs: {
    organizationNameInput: 'input#org-name',
    descriptionInput: 'input#org-description',
    domainInput: '#domain-or-ip',
    portInput: '#port',
    databaseInput: '#database',
    usernameInput: '#username',
    passwordInput: '#password',
    confirmDeleteInput: '#confirm-delete'
  },

  /**
   * Dropdowns and pickers
   */
  dropdowns: {
    transferFrequencyDropdown:
      'button[data-testid-key="edit-organization-modal-transfer-frequency-select"] span:contains("Daily")',
    transferFrequencyOption: (freq: string) =>
      `div[role="option"][data-key="${freq}"]`,
    startTimeDropdown: 'button[aria-label="Start Time"]',
    startTimeOption: (time: string) => `div[role="option"][data-key="${time}"]`,
    adminDropdown:
      '[data-testid="basic-picker--container"]:has(span:contains("Select or create admins")) button[data-testid="basic-picker--button"]',
    adminCheckbox: (email: string) =>
      `div[role="row"][data-key="${email}"] input[type="checkbox"]`,
    vendorDropdown: 'button:has(span:contains("Select vendor"))',
    vendorOption: (vendor: string) =>
      `div[role="option"][data-key="${vendor}"]`,
    orgNameDropdown: 'div[data-testid="organization-picker-wrapper"] button'
  },

  /**
   * Filter components
   */
  filters: {
    orgNameFilterTextbox: 'input[placeholder="Organization Name"]',
    orgNameCheckbox: 'div[data-selection-mode="multiple"] label > div'
  },

  /**
   * Table and grid components
   */
  table: {
    listOfOrgnization: 'div.ag-viewport div[col-id="name"]',
    rowsPerPageTrigger: '[data-testid="fancy-data-table-page-size-trigger"]',
    rowsPerPageListbox: '[data-testid="fancy-data-table-page-size-listbox"]',
    rowsPerPageOption: (value: string) =>
      `[data-testid="fancy-data-table-page-size-listbox"] [data-key="${value}"]`,
    selectedValue:
      '[data-testid="fancy-data-table-page-size-trigger"] span.line-clamp-1',
    lstFrequencyColumn: 'div.ag-cell-value[col-id="frequency"] > div',
    lstLastUpdatedColumn: 'div.ag-cell-value[col-id="updated_at"] span',
    gridContainer: '.ag-center-cols-container',
    orgNameCell: '.ag-cell[col-id="name"]',
    rowLocator: 'div.ag-viewport.ag-center-cols-viewport .ag-row',
    menuButton:
      'div[role="gridcell"][col-id="actions"] button[aria-label="Menu"] > span > svg',
    actionsMenu: 'div[role="menu"]',
    actionItemRole: (actionButton: string) =>
      `div[role="menuitem"]:contains("${actionButton}")`,
    orgRow: 'div[role="row"]',
    lstOrgName: 'div[col-id="name"][role="gridcell"] div',
    statusCell: 'div[col-id="status"][role="gridcell"] div[role="gridcell"]',
    lstStatus: 'div[col-id="status"] div[role="gridcell"]',
    orgNameList: 'div.ag-viewport div[col-id="name"] div'
  },

  /**
   * Messages and notifications
   */
  messages: {
    orgNameError: 'span.text-destructive',
    successToaster: 'div:contains("Organization Successfully Created!")',
    duplicateOrganizationError: 'span[slot="errorMessage"].text-destructive',
    connectionSuccessMessage:
      'div:has(div.font-bold:contains("Connection Success"))',
    toastMessage: (orgName: string) =>
      `ol[tabindex="-1"] li[role="alert"]:contains("Organization Deleted"):contains("${orgName}")`,
    errorMessage: 'div.p-4',
    invalidDeleteError: 'span[slot="errorMessage"].text-destructive'
  },

  /**
   * General elements
   */
  general: {
    bodyTag: 'body'
  }
} as const

export type EhrConnectionPageSelectors = typeof EhrConnectionPage
