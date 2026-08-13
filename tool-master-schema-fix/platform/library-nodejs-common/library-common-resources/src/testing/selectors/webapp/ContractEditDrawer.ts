/**
 * Contract Edit Drawer Component Selectors
 * Webapp-specific pane for editing a contract's own fields, reachable from
 * both the contracts list row menu and the contract details page.
 */

export const ContractEditDrawerSelectors = {
  /** Main drawer container */
  container: 'contract-edit-drawer--container',
  /** Header section */
  header: 'contract-edit-drawer--header',
  /** Title heading in header (testIdKey) */
  titleKey: 'contract-edit-drawer--title',
  /** Description text in header */
  descriptionKey: 'contract-edit-drawer--description',
  /** Content section (scrollable area) */
  content: 'contract-edit-drawer--content',
  /** Field wrapper for contract name field */
  contractNameFieldWrapper: 'contract-edit-drawer--contract-name-field-wrapper',
  /** Contract name text field (testIdKey) */
  contractNameFieldKey: 'contract-edit-drawer--contract-name-field',
  /** Field wrapper for payer field */
  payerFieldWrapper: 'contract-edit-drawer--payer-field-wrapper',
  /** Payer picker field (testIdKey) */
  payerFieldKey: 'contract-edit-drawer--payer-field',
  /** Field wrapper for organization field */
  organizationFieldWrapper: 'contract-edit-drawer--organization-field-wrapper',
  /** Organization picker field (testIdKey) */
  organizationFieldKey: 'contract-edit-drawer--organization-field',
  /** Field wrapper for effective date field */
  effectiveDateFieldWrapper:
    'contract-edit-drawer--effective-date-field-wrapper',
  /** Effective date picker field (testIdKey) */
  effectiveDateFieldKey: 'contract-edit-drawer--effective-date-field',
  /** Field wrapper for end date field */
  endDateFieldWrapper: 'contract-edit-drawer--end-date-field-wrapper',
  /** End date picker field (testIdKey) */
  endDateFieldKey: 'contract-edit-drawer--end-date-field',
  /** Field wrapper for status field */
  statusFieldWrapper: 'contract-edit-drawer--status-field-wrapper',
  /** Status picker field (testIdKey) */
  statusFieldKey: 'contract-edit-drawer--status-field',
  /** Footer section with action buttons */
  footer: 'contract-edit-drawer--footer',
  /** Close button (X icon) */
  closeButtonKey: 'contract-edit-drawer--close-button',
  /** Cancel button (testIdKey) */
  cancelButtonKey: 'contract-edit-drawer--cancel-button',
  /** Save button (testIdKey) */
  saveButtonKey: 'contract-edit-drawer--save-button'
} as const
