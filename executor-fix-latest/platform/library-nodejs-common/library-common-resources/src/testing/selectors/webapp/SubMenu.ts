/**
 * SubMenu Component Selectors
 * Webapp-specific component for collapsible navigation submenus.
 */

export const SubMenuSelectors = {
  /** Container for the entire submenu */
  container: 'sub-menu--container',
  /** Toggle button that expands/collapses the submenu */
  toggleButton: 'sub-menu--toggle-button',
  /** Container for submenu items when expanded */
  itemsContainer: 'sub-menu--items-container',
  /** List element containing menu items */
  itemsList: 'sub-menu--items-list'
} as const
