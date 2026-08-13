import { Outlet, useMatches, type useRouterState } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { TestSelectors } from '@/library-common-resources/testing'
import { RootLayoutWrapper } from '@/src/components/layout/RootLayoutWrapper'
import { TempLoading } from '@/src/components/layout/TempLoading'
import type { RootLayoutWrapperProps } from '@/src/components/layout/types'
import MainNavigation from '@/src/components/navigation/MainNavigation'
import MainSidebar from '@/src/components/navigation/MainSidebar'
import PageNotFound from '@/src/components/ui/PageNotFound'
import { useAuth } from '@/src/hooks/useAuth'
import { useDebugLog } from '@/src/hooks/useDebugLog'
import { useStores } from '@/src/hooks/useStores'
import { Loader } from '../ui/Loader'

interface AuthorizedLayoutProps
  extends Omit<RootLayoutWrapperProps, 'children' | 'header' | 'sidebar'> {
  router: ReturnType<typeof useRouterState>
}

export const AuthorizedLayout = observer((props: AuthorizedLayoutProps) => {
  const { user: currentUser } = useAuth()
  const { info, warn } = useDebugLog()
  const stores = useStores()
  const { rbacStore, organizationsStore } = stores
  const routeMatches = useMatches()
  const lastRouteMatch = routeMatches[routeMatches.length - 1]
  const routeId = lastRouteMatch.routeId

  if (!currentUser) {
    // This shouldn't happen but if it does, to prevent
    // 404 pages from showing even temporarily, we return a loading state
    // in the past when permissions were in a hook it may have been due to timing differences between the hook and the store data
    info(
      'currentUser is not defined, even though user is defined on userProfileQuery.data?.user, so showing loading state'
    )
    return (
      <TempLoading
        testId={TestSelectors.webapp.RootLayoutSelectors.userLoading}
      />
    )
  }

  const currentPath = props.router.location.pathname
  // Check if user has permission to access the current route
  if (!rbacStore.userCanAccessRoute(currentPath)) {
    warn(
      `User does not have permission to access ${currentPath} (routeId: ${routeId}), showing 404`,
      currentUser
    )
    return <PageNotFound />
  }

  return (
    <Loader stores={organizationsStore.initialLoader}>
      <RootLayoutWrapper
        header={<MainNavigation />}
        sidebar={<MainSidebar />}
        {...props}
      >
        <div
          id="main-content-outlet-wrapper"
          className="flex flex-col screen:overflow-auto flex-1 relative"
        >
          <Outlet />
        </div>
      </RootLayoutWrapper>
    </Loader>
  )
})
