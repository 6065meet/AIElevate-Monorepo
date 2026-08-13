/**
 * Organization Picker Component Selectors
 * Webapp-specific component for organization selection.
 */

export const OrganizationPickerSelectors = {
  /** Wrapper container for the organization picker */
  wrapper: 'organization-picker--wrapper',

  /** TestIdKeys used by child components */
  testIdKeys: {
    /** BasicPicker component key */
    basicPicker: 'organization-picker'
  }
} as const
