/**
 * General Modifier Drawer Component Selectors
 * Webapp-specific component for creating and editing contract modifiers.
 */

export const ModifierDrawerSelectors = {
  /** Main drawer container */
  container: 'modifier-drawer--container',
  /** Header section */
  header: 'modifier-drawer--header',
  /** Title heading in header (testIdKey) */
  titleKey: 'modifier-drawer--title',
  /** Description text in header */
  descriptionKey: 'modifier-drawer--description',
  /** Content section (scrollable area) */
  content: 'modifier-drawer--content',
  /** Field wrapper for modifier field */
  modifierFieldWrapper: 'modifier-drawer--modifier-field-wrapper',
  /** Modifier text field (testIdKey) */
  modifierFieldKey: 'modifier-drawer--modifier-field',
  /** Field wrapper for modifier code field */
  modifierCodeFieldWrapper: 'modifier-drawer--modifier-code-field-wrapper',
  /** Modifier code select field (testIdKey) */
  modifierCodeSelectKey: 'modifier-drawer--modifier-code-select',
  /** Field wrapper for license number field */
  licenseNumberFieldWrapper: 'modifier-drawer--license-number-field-wrapper',
  /** License number text field (testIdKey) */
  licenseNumberFieldKey: 'modifier-drawer--license-number-field',
  /** Field wrapper for plan type field */
  planFieldWrapper: 'modifier-drawer--plan-field-wrapper',
  /** Plan type select field (testIdKey) */
  planSelectKey: 'modifier-drawer--plan-select',
  /** Field wrapper for description field */
  descriptionFieldWrapper: 'modifier-drawer--description-field-wrapper',
  /** Description text field (testIdKey) */
  descriptionFieldKey: 'modifier-drawer--description-field',
  /** Footer section with action buttons */
  footer: 'modifier-drawer--footer',
  /** Close button (X icon) */
  closeButtonKey: 'modifier-drawer--close-button',
  /** Cancel button (testIdKey) */
  cancelButtonKey: 'modifier-drawer--cancel-button',
  /** Save/Create button (testIdKey) */
  saveButtonKey: 'modifier-drawer--save-button',
  /** Actions menu testIdKey */
  actionsMenuKey: 'modifier-drawer--actions-menu'
} as const
