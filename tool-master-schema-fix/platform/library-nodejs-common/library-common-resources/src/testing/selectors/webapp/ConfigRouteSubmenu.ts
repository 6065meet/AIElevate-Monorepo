/**
 * Config Route Submenu Component Selectors
 * Webapp-specific component for configuration submenu navigation.
 */

export const ConfigRouteSubmenuSelectors = {
  /** Container for the entire submenu */
  container: 'config-route-submenu--container',
  /** Submenu title heading */
  title: 'config-route-submenu--title',
  /** Search container */
  searchContainer: 'config-route-submenu--search-container',
  /** Search input field */
  searchInput: 'config-route-submenu--search-input',
  /** Content area containing submenus */
  content: 'config-route-submenu--content',
  /** No results message container */
  noResults: 'config-route-submenu--no-results',

  /** TestIdKeys used by child components */
  testIdKeys: {
    /** Clear search button key */
    clearSearchButton: 'clear-search-button',
    /** Authentication submenu key */
    authSubmenu: 'auth-submenu',
    /** User management submenu key */
    userManagementSubmenu: 'user-management-submenu',
    /** Status link key */
    statusLink: 'status-link',
    /** Microsoft link key */
    microsoftLink: 'microsoft-link',
    /** Magic link key */
    magiclinkLink: 'magiclink-link',
    /** SAML link key */
    samlLink: 'saml-link',
    /** Security settings link key */
    securitySettingsLink: 'security-settings-link',
    /** Accounts link key */
    accountsLink: 'accounts-link',
    /** Roles link key */
    rolesLink: 'roles-link'
  }
} as const
