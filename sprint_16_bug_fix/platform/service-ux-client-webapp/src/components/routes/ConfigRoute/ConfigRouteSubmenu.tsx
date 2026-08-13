import { Button } from '@ailevate/design-system'
import { SearchIcon, XIcon } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { useCallback, useState } from 'react'
import { SubMenu, type SubMenuItem } from '@/src/components/navigation/SubMenu'
import { usePermissions } from '@/src/hooks/usePermissions'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

interface SubmenuRoute extends SubMenuItem {
  id: string
  path: string
}

const ConfigRouteSubmenuWrapper = observer(() => {
  const { t } = useTypedI18n()
  const [searchTerm, setSearchTerm] = useState('')
  const { currentUserCanAccessRoute } = usePermissions()
  const { authMethodStatusStore } = useStores()

  // Create a map of auth method IDs to their route configurations
  const AUTH_METHOD_ROUTES = {
    microsoft: {
      id: 'microsoft',
      path: '/config/microsoft',
      nameKey: 'routes.config.microsoft.title' as const
    },
    email: {
      id: 'magiclink',
      path: '/config/magiclink',
      nameKey: 'routes.config.magiclink.title' as const
    },
    saml: {
      id: 'saml',
      path: '/config/saml',
      nameKey: 'routes.config.auth.saml.title' as const
    },
    google: {
      id: 'google',
      path: '/config/google',
      nameKey: 'routes.config.auth.google.title' as const
    }
  } as const

  // Base routes that are always available
  const BASE_AUTH_ROUTES = [
    {
      id: 'status',
      path: '/config/status',
      nameKey: 'routes.config.status.submenuTitle' as const
    },
    {
      id: 'security-settings',
      path: '/config/security-settings',
      nameKey: 'routes.config.securitySettings.title' as const
    }
  ] as const

  // Dynamically build AUTH_ROUTES based on enabled auth methods
  const AUTH_ROUTES = [
    ...BASE_AUTH_ROUTES,
    // Add auth method routes only if they are enabled (active)
    ...authMethodStatusStore.authMethods
      .filter(
        method =>
          method.active &&
          AUTH_METHOD_ROUTES[method.id as keyof typeof AUTH_METHOD_ROUTES]
      )
      .map(
        method =>
          AUTH_METHOD_ROUTES[method.id as keyof typeof AUTH_METHOD_ROUTES]
      )
  ].filter(item => {
    return currentUserCanAccessRoute(item.path)
  }) as SubmenuRoute[]

  const USER_MANAGEMENT_ROUTES = [
    {
      id: 'accounts',
      path: '/config/accounts',
      nameKey: 'routes.config.accounts.title' as const
    },
    {
      id: 'roles',
      path: '/config/roles',
      nameKey: 'routes.config.roles.title' as const
    }
  ].filter(item => {
    return currentUserCanAccessRoute(item.path)
  }) as SubmenuRoute[]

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

  return (
    <div>
      <h2 className="text-[1rem] font-normal text-[#505050] dark:text-white">
        {t('routes.config.title')}
      </h2>
      <div className="flex flex-col my-4">
        <div className="flex items-center border dark:bg-[#202124] border-[#B0B0B0] rounded-lg p-2 h-8 mb-4">
          <SearchIcon className="text-[#B0B0B0] mr-2" />
          <input
            type="text"
            placeholder={t('common.search')}
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="flex-1 outline-none dark:bg-[#202124] w-4"
          />
          {searchTerm && (
            <Button
              className="size-6"
              variant="ghost"
              size="icon"
              iconBefore={<XIcon />}
              onClick={clearSearch}
            >
              {t('common.clear')}
            </Button>
          )}
        </div>
        {hasNoResults ? (
          <div className="text-center py-8">{t('common.noResultsFound')}</div>
        ) : (
          <>
            {filteredAuthRoutes && filteredAuthRoutes.length > 0 && (
              <SubMenu
                title="authSubMenu.authentication"
                items={filteredAuthRoutes}
                defaultOpen={true}
                isOpen={isFiltered}
                onItemClick={clearSearch}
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
