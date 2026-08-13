import { SearchIcon } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { useCallback, useEffect, useState } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import { Button } from '@/service-design-system'
import { SubMenu, type SubMenuItem } from '@/src/components/navigation/SubMenu'
import { ROUTES } from '@/src/config/routeConstants'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { useGetLoginMethodsQuery } from '@/src/queries/useGetLoginMethodsQuery'
import { StandardIcon } from '../../ui/StandardIcon'

interface SubmenuRoute extends SubMenuItem {}

// all possible auth method routes
const ALL_AUTH_METHOD_ROUTES: Record<string, SubmenuRoute> = {
  microsoft: {
    id: 'microsoft',
    path: ROUTES.MICROSOFT,
    nameKey: 'routes.config.microsoft.title',
    testidKey:
      TestSelectors.webapp.ConfigRouteSubmenuSelectors.testIdKeys.microsoftLink
  },
  email: {
    id: 'magiclink',
    path: ROUTES.MAGICLINK,
    nameKey: 'routes.config.magiclink.title',
    testidKey:
      TestSelectors.webapp.ConfigRouteSubmenuSelectors.testIdKeys.magiclinkLink
  }
} as const

// Base routes that are always available at the START of the auth routes
const ALL_BASE_AUTH_ROUTES: SubmenuRoute[] = [
  {
    id: 'status',
    path: ROUTES.STATUS,
    nameKey: 'routes.config.status.submenuTitle',
    testidKey:
      TestSelectors.webapp.ConfigRouteSubmenuSelectors.testIdKeys.statusLink
  }
] as const

// Base routes that are always available at the END of the auth routes
const ALL_BASE_AUTH_ROUTES_END: SubmenuRoute[] = [
  {
    id: 'security-settings',
    path: ROUTES.SECURITY_SETTINGS,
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
    path: ROUTES.ACCOUNTS,
    nameKey: 'routes.config.accounts.title',
    testidKey:
      TestSelectors.webapp.ConfigRouteSubmenuSelectors.testIdKeys.accountsLink
  },
  {
    id: 'roles',
    path: ROUTES.ROLES,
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
      .map(
        method =>
          ALL_AUTH_METHOD_ROUTES[
            method.id as keyof typeof ALL_AUTH_METHOD_ROUTES
          ]
      ),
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
    <div
      data-testid={TestSelectors.webapp.ConfigRouteSubmenuSelectors.container}
    >
      <h2
        className="text-[1rem] font-normal text-[#505050] dark:text-white"
        data-testid={TestSelectors.webapp.ConfigRouteSubmenuSelectors.title}
      >
        {t('routes.config.title')}
      </h2>
      <div
        className="flex flex-col my-4"
        data-testid={TestSelectors.webapp.ConfigRouteSubmenuSelectors.content}
      >
        <div
          className="flex items-center border dark:bg-[#202124] border-[#B0B0B0] rounded-lg p-2 h-8 mb-4"
          data-testid={
            TestSelectors.webapp.ConfigRouteSubmenuSelectors.searchContainer
          }
        >
          <SearchIcon className="text-[#B0B0B0] mr-2" />
          <input
            type="text"
            placeholder={t('common.search')}
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="flex-1 outline-none dark:bg-[#202124] w-4"
            data-testid={
              TestSelectors.webapp.ConfigRouteSubmenuSelectors.searchInput
            }
          />
          {searchTerm && (
            <Button
              className="size-6"
              variant="ghost"
              size="icon"
              iconBefore={<StandardIcon type="close" />}
              onClick={clearSearch}
              testIdKey={
                TestSelectors.webapp.ConfigRouteSubmenuSelectors.testIdKeys
                  .clearSearchButton
              }
            >
              {t('common.clear')}
            </Button>
          )}
        </div>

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
                    TestSelectors.webapp.ConfigRouteSubmenuSelectors.testIdKeys
                      .userManagementSubmenu
                  }
                />
              )}
          </>
        )}
      </div>
    </div>
  )
})

export default function ConfigRouteSubmenu() {
  //note: this component has to be a function component, which an 'observer' component cannot be - so instead we return the observer component inside a function component
  return <ConfigRouteSubmenuWrapper />
}
