/**
 * User Management Page Selectors
 * Organized by sections and components within the user management/accounts page
 */
export const UserManagementPage = {
  /**
   * Navigation
   */
  navigation: {
    accountsSectionLink: 'a[href="/config/accounts"]',
    rolesLink: 'a[href="/config/roles"]'
  },

  /**
   * Page headers
   */
  headers: {
    breadcrumbAccounts: 'span.font-normal.text-foreground',
    accountsTitle: 'h1.scroll-m-20.text-2xl',
    instructionText: 'p[data-testid="page-instructions"]',
    rolesHeaderLabel: '#main-content-outlet-wrapper h1'
  },

  /**
   * Main action buttons
   */
  buttons: {
    addUserButton: 'a[href="/config/accounts/add"]',
    previousButton: 'button:has(span:contains("Previous"))',
    nextButton: 'button:has(span:contains("Next"))',
    addFilterButton: 'button[aria-label="Add Filter"]',
    columnSettingsButton:
      'button:has(span.sr-only:contains("Column Settings"))',
    kabobMenuButton: 'div.items-stretch > button[aria-label="Menu"]',
    actionButton: 'button:has(span:contains("Actions"))',
    deleteUserButton:
      'section[role="dialog"] button[data-variant="destructive"]',
    csvExportOption: 'div[role="menuitem"]:contains("CSV")',
    resetToDefaultButton:
      'section[role="dialog"] button:has(span:contains("Reset to Default"))',
    cancelAddUserButton: 'button[aria-label="Cancel"]',
    addUserModalButton:
      'section[role="dialog"] button:has(span:contains("Add User"))',
    assignRoleButton: 'button:has(span:contains("Assign Role"))',
    addToRoleButton: 'button[aria-label="Add to Role"]',
    removeUserButton: 'button[aria-label="Remove Users"]',
    removeUserPopupButton:
      'section[role="dialog"] button:contains("Remove User")',
    saveButton: 'button > span:contains("Save Changes")',
    cancelButton: 'button[aria-label="Cancel"]',
    selectAllButton: '[data-testid="select-all-button"]',
    clearAllButton: '[data-testid="clear-all-button"]',
    clearButton: 'button[aria-label="Clear input"]'
  },

  /**
   * Tabs and status
   */
  tabs: {
    totalAccountsTab: 'span:contains("Total Accounts")'
  },

  /**
   * Sort indicators
   */
  sortIndicators: {
    sortIndicatorEmail:
      'div.ag-header-cell-label:has(span[data-ref="eText"]:contains("Email")) span[data-ref="eSortIndicator"]',
    sortIndicatorRole:
      'div.ag-header-cell-label:has(span[data-ref="eText"]:contains("Role")) span[data-ref="eSortIndicator"]',
    sortIndicatorLastSignIn:
      'div.ag-header-cell-label:has(span[data-ref="eText"]:contains("Last Sign-In")) span[data-ref="eSortIndicator"]',
    sortIndicatorAuthType:
      'div.ag-header-cell-label:has(span[data-ref="eText"]:contains("Authentication Type")) span[data-ref="eSortIndicator"]'
  },

  /**
   * Pagination controls
   */
  pagination: {
    rowsButton: 'button[data-testid="fancy-data-table-page-size-trigger"]',
    rowsListbox: 'div[role="dialog"] [role="listbox"]',
    rowsOption: '[role="option"]',
    pagerDescription:
      'div > span[data-testid="fancy-data-table-page-description"]',
    rowsPerPageOption: (value: string) =>
      `div[role="dialog"] [role="listbox"] [data-key="${value}"]`
  },

  /**
   * Table components
   */
  table: {
    emailColumnHeader: 'div.ag-header-cell[col-id="email"]',
    scrollableContainer: 'div.ag-body-horizontal-scroll-viewport',
    columnHeadersRow: 'div.ag-header-row.ag-header-row-column',
    emailColumn: 'div[role="gridcell"][col-id="email"]',
    headerSelectAllCheckbox:
      'div.ag-header-row div.ag-wrapper.ag-checkbox-input-wrapper[data-ref="eWrapper"]',
    lastSignInCell: (rowIndex: number) =>
      `div[role="row"][row-index="${rowIndex}"] div[col-id="lastSignIn"]`,
    menuButtonSelector: (rowIndex: number) =>
      `[row-index="${rowIndex - 1}"] [col-id="actions"] button[aria-label="Menu"]`,
    menuItemSelector: (label: string) =>
      `div[role="menuitem"]:contains("${label}")`,
    checkboxSelector:
      'div[role="row"][row-index="0"] div[role="gridcell"][col-id="ag-Grid-SelectionColumn"] div.ag-wrapper.ag-checkbox-input-wrapper[data-ref="eWrapper"]',
    accountListRows: 'div.ag-center-cols-container div[role="row"]',
    accountListEmails:
      'div.ag-center-cols-container div[role="row"] > div[role="gridcell"][col-id="email"]'
  },

  /**
   * Dialogs and modals
   */
  dialogs: {
    filterDialog: 'section[role="dialog"]',
    filterLabels: 'section[role="dialog"] label',
    columnSettingsOptionsSection:
      'section[role="dialog"] div[data-testid="column-item-email"]',
    addUserModal: 'div:has(div:contains("Add a User")) section[role="dialog"]',
    deleteButtonFromActionMenu: 'div[data-key="react-aria-3"]',
    editButtonFromActionMenu: 'div[data-key="react-aria-1"]',
    deleteMessageLabel: 'div.py-4.font-medium',
    cancelButtonForDeleteModal:
      'div.flex-col-reverse button[data-variant="outline"]',
    deleteUserButtonModal:
      'div.flex-col-reverse button[data-variant="destructive"]',
    removeUserPopUpLabel: 'div h2[slot="title"]'
  },

  /**
   * Form inputs
   */
  inputs: {
    emailAddressTextbox: 'section[role="dialog"] input#email',
    userRoleSelection: 'section[role="dialog"] button[aria-haspopup="listbox"]',
    roleSelector: (role: string) =>
      `div[data-selection-mode="single"] div:has(div:contains("${role}"))`
  },

  /**
   * Filter components
   */
  filters: {
    emailFilter:
      'div[data-testid="basic-picker"]:nth-child(1) button[data-testid="basic-picker--button"][data-size="sm"]',
    emailFilterTextbox: 'input[data-control-type="search"]',
    emailFilterCheckbox: (email: string) =>
      `div[aria-label="${email}"] div.text-current`,
    emailFilterAccountCheckbox: 'div.text-current',
    authTypeDropdown:
      'button[data-testid="basic-picker--button"] span:contains("Authentication Type")',
    authOptionsMenu: 'section[role="dialog"]',
    microsoftCheckbox:
      'div[role="row"][aria-label="Microsoft"] input[type="checkbox"]',
    magicLinkCheckbox:
      'div[role="row"][aria-label="Magic Link"] input[type="checkbox"]',
    emailDropdownButton: 'button:has(span:contains("Email"))',
    emailOptionsSection: 'section[role="dialog"][aria-labelledby]',
    authenticationTypeFilter:
      'button[data-testid="basic-picker--button"] > span:contains("Authentication Type")',
    filterOption: (option: string) =>
      `section[role="dialog"] label:contains("${option}")`,
    authenticationSearchTextbox: 'input[placeholder="Authentication Type"]',
    authenticationCheckbox: 'div[role="gridcell"] label[slot="selection"]',
    authenticationTypeGrid: 'div[aria-label="Microsoft"]',
    lastSignInFilter: 'button[aria-label="Date Range"]',
    roleFilter: 'button:has(span:contains("Role"))',
    roleFilterOption: (role: string) =>
      `div[role="option"]:has(div:contains("${role}"))`,
    roleSearchTextbox: 'input[placeholder="Role"]',
    roleCheckbox: (role: string) =>
      `div[data-testid="basic-picker--gridlistitem"] div[role="gridcell"]:contains("${role}")`,
    roleGrid: (role: string) => `div[aria-label="${role}"]`
  },

  /**
   * Messages and validation
   */
  messages: {
    emailAddressValidationText:
      'section[role="dialog"] span[slot="errorMessage"]',
    userSelectionLabel: 'div.flex-wrap span.text-sm.font-medium',
    successUserLabel: 'div.text-left > div:nth-child(1)',
    noResultFoundLabel: 'div.p-4.text-center.text-muted-foreground',
    noResultFoundFilterLabel: 'div.flex-1 div.text-muted-foreground',
    emailErrorMessage: 'span[slot="errorMessage"]'
  },

  /**
   * Menu and actions
   */
  menu: {
    exportOptionSelector:
      '[data-testid="accounts-universal-menu"] div[role="menuitem"]',
    coloumnCustomizationMenu:
      'button[data-size="icon"]:has(span:contains("Column Settings"))',
    coloumnCustomizationOptions: (option: string) =>
      `div[dir="ltr"] label[data-react-aria-pressable="true"]:contains("${option}")`
  },

  /**
   * Roles section
   */
  roles: {
    rolesName: 'span.ag-group-value',
    rolesDesc: 'div[col-id="description"][role="gridcell"]',
    userAssigned: 'div[col-id="usersAssigned"][role="gridcell"]',
    rowsForRoles: 'div.ag-center-cols-container div[role="row"]',
    parentRow: 'div[role="row"]',
    listOfAdminstratorUser: 'div[col-id="users"][role="gridcell"]',
    userEmailRoleSection:
      'section[aria-label="Assign Role to Users"] div[data-testid="basic-picker--container"]',
    accordianDropdown: (rowIndex: number) =>
      `div[aria-rowindex="${rowIndex}"] span.ag-icon-tree-closed`,
    emailFilterText: (email: string) => `div[aria-label="${email}"]`,
    addSpecificRoleButtonText: (buttonText: string) =>
      `button[aria-label="Add to Role"] span:contains("${buttonText}")`,
    adminUserAssignedCount: 'div[row-id="0"] div[col-id="usersAssigned"]'
  },

  /**
   * Loading and status
   */
  loading: {
    loadingState: 'div[data-testid="loading-animation"]'
  },

  /**
   * General elements
   */
  general: {
    bodyTag: 'body',
    emailCheckbox:
      'section[role="dialog"] label[data-disabled="true"]:has(input[disabled][type="checkbox"]) input[disabled][type="checkbox"]'
  }
} as const

export type UserManagementPageSelectors = typeof UserManagementPage
