import { observer } from 'mobx-react-lite'
import { useCallback, useEffect, useState } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import { TextField } from '@/service-design-system'
import { SubMenu, type SubMenuItem } from '@/src/components/navigation/SubMenu'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { useGetLoginMethodsQuery } from '@/src/queries/useGetLoginMethodsQuery'

interface SubmenuRoute extends SubMenuItem {}

// all possible auth method routes
const ALL_AUTH_METHOD_ROUTES: Record<string, SubmenuRoute> = {
  microsoft: {
    id: 'microsoft',
    path: '/config/microsoft',
    nameKey: 'routes.config.microsoft.title',
    testidKey:
      TestSelectors.webapp.ConfigRouteSubmenuSelectors.testIdKeys.microsoftLink
  },
  email: {
    id: 'magiclink',
    path: '/config/magiclink',
    nameKey: 'routes.config.magiclink.title',
    testidKey:
      TestSelectors.webapp.ConfigRouteSubmenuSelectors.testIdKeys.magiclinkLink
  },
  saml: {
    id: 'saml',
    path: '/config/saml',
    nameKey: 'routes.config.saml.title',
    testidKey:
      TestSelectors.webapp.ConfigRouteSubmenuSelectors.testIdKeys.samlLink
  }
} as const

// Base routes that are always available at the START of the auth routes
const ALL_BASE_AUTH_ROUTES: SubmenuRoute[] = [
  {
    id: 'status',
    path: '/config/status',
    nameKey: 'routes.config.status.submenuTitle',
    testidKey:
      TestSelectors.webapp.ConfigRouteSubmenuSelectors.testIdKeys.statusLink
  }
] as const

// Base routes that are always available at the END of the auth routes
const ALL_BASE_AUTH_ROUTES_END: SubmenuRoute[] = [
  {
    id: 'security-settings',
    path: '/config/security-settings',
    nameKey: 'routes.config.securitySettings.title',
    testidKey:
      TestSelectors.webapp.ConfigRouteSubmenuSelectors.testIdKeys
        .securitySettingsLink
  }
] as const

// all possible user management routes
const ALL_USER_MANAGEMENT_ROUTES: SubmenuRoute[] = [
  {
    id: 'accounts',
    path: '/config/accounts',
    nameKey: 'routes.config.accounts.title',
    testidKey:
      TestSelectors.webapp.ConfigRouteSubmenuSelectors.testIdKeys.accountsLink
  },
  {
    id: 'roles',
    path: '/config/roles',
    nameKey: 'routes.config.roles.title',
    testidKey:
      TestSelectors.webapp.ConfigRouteSubmenuSelectors.testIdKeys.rolesLink
  }
] as const

const ConfigRouteSubmenuWrapper = observer(() => {
  const { t } = useTypedI18n()
  const [searchTerm, setSearchTerm] = useState('')
  const { authMethodStatusStore, rbacStore } = useStores()
  const { data: supportedLoginMethods } = useGetLoginMethodsQuery()

  // Dynamically build AUTH_ROUTES based on enabled auth methods
  const AUTH_ROUTES = [
    ...ALL_BASE_AUTH_ROUTES,
    ...authMethodStatusStore.authMethods
      .filter(
        method =>
          method.active && Object.hasOwn(ALL_AUTH_METHOD_ROUTES, method.id)
      )
      .map(method => ALL_AUTH_METHOD_ROUTES[method.id]),
    ...ALL_BASE_AUTH_ROUTES_END
  ].filter(item => {
    // Add auth method routes only if they are enabled (active)
    return rbacStore.userCanAccessRoute(item.path)
  })

  // permission-trim the user management routes
  const USER_MANAGEMENT_ROUTES: SubmenuRoute[] =
    ALL_USER_MANAGEMENT_ROUTES.filter(item => {
      return rbacStore.userCanAccessRoute(item.path)
    })

  const matchesFilter = (item: SubmenuRoute) => {
    if (!searchTerm) return true
    if (!searchTerm.trim()) return true
    if (!item) return false
    const searchTermLower = searchTerm.toLowerCase()
    if (item.id?.toLowerCase().includes(searchTermLower)) return true
    if (item.nameKey && t(item.nameKey).toLowerCase().includes(searchTermLower))
      return true
    if (item.path?.toLowerCase().includes(searchTermLower)) return true
    return false
  }
  const clearSearch = useCallback(() => {
    // timeout here is essentially Vue's nextTick() to prevent some visual anomalies when the user clicks a submenu item
    setTimeout(() => setSearchTerm(''), 0)
  }, [setSearchTerm])
  const isFiltered = searchTerm ? searchTerm !== '' : false
  const filteredAuthRoutes = AUTH_ROUTES?.filter(item => {
    return matchesFilter(item)
  })
  const filteredUserManagementRoutes = USER_MANAGEMENT_ROUTES?.filter(item => {
    return matchesFilter(item)
  })

  const hasNoResults =
    isFiltered &&
    (!filteredAuthRoutes || filteredAuthRoutes.length === 0) &&
    (!filteredUserManagementRoutes || filteredUserManagementRoutes.length === 0)

  // Initialize auth method status store when login methods are available
  // This ensures submenu items are available even on direct refresh of subpages
  useEffect(() => {
    if (
      supportedLoginMethods &&
      !authMethodStatusStore.isInitializing &&
      authMethodStatusStore.authMethods.length === 0
    ) {
      authMethodStatusStore.initialize(supportedLoginMethods)
    }
  }, [
    supportedLoginMethods,
    authMethodStatusStore.isInitializing,
    authMethodStatusStore.authMethods.length
  ])

  return (
    // h-full flex column: the title and search stay pinned; only the menu
    // lists below them scroll (see the overflow wrapper further down).
    <div
      className="h-full flex flex-col"
      data-testid={TestSelectors.webapp.ConfigRouteSubmenuSelectors.container}
    >
      <h2
        className="text-[1rem] font-normal text-token-base-text"
        data-testid={TestSelectors.webapp.ConfigRouteSubmenuSelectors.title}
      >
        {t('routes.config.title')}
      </h2>
      <div
        className="flex flex-col mt-4 flex-1 min-h-0"
        data-testid={TestSelectors.webapp.ConfigRouteSubmenuSelectors.content}
      >
        {/* DS TextField (search type: icon + built-in clear + the standard
            focus ring) replacing a hand-rolled input that had neither the
            component's styling nor a focus state. */}
        <div
          // p-1/-m-1 gives the TextField focus ring room inside the
          // subpanel, which clips overflow (the ring was cut off left and
          // right); mb-3 + the 4px bottom padding keeps the original 16px
          // rhythm below the field.
          className="p-1 -mx-1 -mt-1 mb-3"
          data-testid={
            TestSelectors.webapp.ConfigRouteSubmenuSelectors.searchContainer
          }
        >
          <TextField
            type="search"
            size="sm"
            placeholder={t('common.search')}
            aria-label={t('common.search')}
            value={searchTerm}
            onChange={setSearchTerm}
            // The QA suite targets the input and clear button by the same
            // test ids the pre-TextField markup carried, so pin them here
            // rather than relying on the DS defaults.
            controlProps={{
              'data-testid':
                TestSelectors.webapp.ConfigRouteSubmenuSelectors.searchInput
            }}
            clearButtonProps={{
              'data-testid-key':
                TestSelectors.webapp.ConfigRouteSubmenuSelectors.testIdKeys
                  .clearSearchButton
            }}
            // The previous clear button showed whenever there was text, not
            // just on hover/focus; keep that so it stays clickable directly.
            alwaysShowClearButton
          />
        </div>

        {/* Scrollable region: just the menu items — px-1/-mx-1 keeps focus
            rings inside this clip, pb-3 keeps the last item off the panel
            edge. */}
        <div className="flex-1 min-h-0 screen:overflow-y-auto px-1 -mx-1 pb-3">
          {hasNoResults ? (
            <div
              className="text-center py-8"
              data-testid={
                TestSelectors.webapp.ConfigRouteSubmenuSelectors.noResults
              }
            >
              {t('common.noResultsFound')}
            </div>
          ) : (
            <>
              {filteredAuthRoutes && filteredAuthRoutes.length > 0 && (
                <SubMenu
                  title="authSubMenu.authentication"
                  items={filteredAuthRoutes}
                  defaultOpen={true}
                  isOpen={isFiltered}
                  onItemClick={clearSearch}
                  testIdKey={
                    TestSelectors.webapp.ConfigRouteSubmenuSelectors.testIdKeys
                      .authSubmenu
                  }
                />
              )}
              {filteredUserManagementRoutes &&
                filteredUserManagementRoutes.length > 0 && (
                  <SubMenu
                    title="authSubMenu.userManagement"
                    items={filteredUserManagementRoutes}
                    defaultOpen={true}
                    isOpen={isFiltered}
                    onItemClick={clearSearch}
                    testIdKey={
                      TestSelectors.webapp.ConfigRouteSubmenuSelectors
                        .testIdKeys.userManagementSubmenu
                    }
                  />
                )}
            </>
          )}
        </div>
      </div>
    </div>
  )
})

export default function ConfigRouteSubmenu() {
  //note: this component has to be a function component, which an 'observer' component cannot be - so instead we return the observer component inside a function component
  return <ConfigRouteSubmenuWrapper />
}
