/**
 * Accounts Route Selectors
 */
export const AccountsRouteSelectors = {
  /** Root container for the accounts route */
  container: 'accounts-route',

  /** Page header (applies to container, title, and instructions) */
  pageHeader: 'accounts-route--page-header',

  /** Universal actions menu (export, share report, etc.) */
  universalMenu: 'accounts-route--universal-menu',

  /** Export button label in the universal actions menu */
  exportButtonLabel: 'accounts-route--export-button-label',

  /** Export button icon in the universal actions menu */
  exportButtonIcon: 'accounts-route--export-button-icon',

  /** Export button in the universal actions menu */
  exportButton: 'accounts-route--export-button',

  /** Filters section */
  filters: {
    /** Email filter picker */
    emailFilter: 'accounts-route--email-filter',

    /** Authentication type filter picker */
    authTypeFilter: 'accounts-route--auth-type-filter',

    /** Status filter picker */
    statusFilter: 'accounts-route--status-filter',

    /** Role filter picker */
    roleFilter: 'accounts-route--role-filter',

    /** Last sign-in date range filter */
    lastSignInFilter: 'accounts-route--last-sign-in-filter',

    /** Add filter button (plus icon) */
    addFilterButton: 'accounts-route--add-filter-button',

    /** Filter options popover */
    filterPopover: 'accounts-route--filter-popover',

    /** Clear all filters button */
    clearAllFiltersButton: 'accounts-route--clear-all-filters-button'
  },

  /** Bulk actions section (shown when rows are selected) */
  bulkActions: {
    /** Selected count label */
    selectedCountLabel: 'accounts-route--selected-count',

    /** Actions menu button */
    actionsMenu: 'accounts-route--actions-menu',
    keys: {
      edit: 'edit',
      export: 'export',
      delete: 'delete'
    }
  },

  /** Add user button */
  addUserButton: 'accounts-route--add-user-button',

  /** Main data table */
  dataTable: {
    /** Data table container */
    container: 'accounts-route--data-table',

    rowActionsMenu: {
      container: 'accounts-route--data-table-selection-actions-menu',
      keys: {
        edit: 'edit',
        delete: 'delete'
      }
    },

    /** AG Grid column IDs */
    columns: {
      /** Email column */
      email: 'email',
      /** Role column */
      role: 'role',
      /** Last sign-in column */
      lastSignIn: 'lastSignIn',
      /** Authentication type column */
      authType: 'authType',
      /** Status column */
      status: 'status',
      /** Actions column */
      actions: 'actions'
    }

    // Note: Pagination controls are provided by FancyDataTable's built-in selectors:
    // - fancy-data-table-page-size-selector (rows per page dropdown)
    // - fancy-data-table-page-description (page info label)
    // - fancy-data-table-page-previous-button (previous page button)
    // - fancy-data-table-page-next-button (next page button)
  },

  /** User Modal (Add/Edit User) */
  userModal: {
    /** Dialog container */
    container: 'accounts-route--user-modal',

    /** Modal title */
    title: 'accounts-route--user-modal-title',

    /** Modal description */
    description: 'accounts-route--user-modal-description',

    /** Email input field */
    emailInput: 'accounts-route--user-modal-email',

    /** Role select dropdown */
    roleSelect: 'accounts-route--user-modal-role-select',

    /** Status toggle/checkbox */
    statusToggle: 'accounts-route--user-modal-status',

    /** Cancel button */
    cancelButton: 'accounts-route--user-modal-cancel',

    /** Submit/Save button */
    submitButton: 'accounts-route--user-modal-submit',

    /** Bulk email item in the modal */
    bulkEmailItem: 'accounts-route--user-modal-bulk-email-item',

    /** Bulk email item label in the modal */
    bulkEmailItemLabel: 'accounts-route--user-modal-bulk-email-item-label'
  }
} as const
