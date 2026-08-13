/**
 * General Provision Drawer Component Selectors
 * Webapp-specific component for creating and editing contract provisions.
 */

export const GeneralProvisionDrawerSelectors = {
  /** Main drawer container */
  container: 'provision-drawer--container',
  /** Header section */
  header: 'provision-drawer--header',
  /** Title heading in header (testIdKey) */
  titleKey: 'provision-drawer--title',
  /** Description text in header (testIdKey) */
  descriptionKey: 'provision-drawer--description',
  /** Divider between header and content */
  divider: 'provision-drawer--divider',
  /** Content section (scrollable area) */
  content: 'provision-drawer--content',
  /** Field wrapper for plan type field */
  planFieldWrapper: 'provision-drawer--plan-field-wrapper',
  /** Plan type select field */
  planSelectKey: 'provision-drawer--plan-select',
  /** Description text field (testIdKey) */
  descriptionFieldKey: 'provision-drawer--description-field',
  /** Footer section with action buttons */
  footer: 'provision-drawer--footer',
  /** Close button (X icon) */
  closeButtonKey: 'provision-drawer--close-button',
  /** Cancel button */
  cancelButtonKey: 'provision-drawer--cancel-button',
  /** Save/Create button */
  saveButtonKey: 'provision-drawer--save-button',
  /** Actions menu testIdKey */
  actionsMenuKey: 'provision-drawer--actions-menu'
} as const
