import { Outlet, useMatches, type useRouterState } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { useEffect, useState } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import { RootLayoutWrapper } from '@/src/components/layout/RootLayoutWrapper'
import { TempLoading } from '@/src/components/layout/TempLoading'
import type { RootLayoutWrapperProps } from '@/src/components/layout/types'
import MainNavigation from '@/src/components/navigation/MainNavigation'
import MainSidebar from '@/src/components/navigation/MainSidebar'
import OnboardingNavigation from '@/src/components/navigation/OnboardingNavigation'
import OnboardingSidebar from '@/src/components/navigation/OnboardingSidebar'
import PageNotFound from '@/src/components/ui/PageNotFound'
import ServerErrorPage from '@/src/components/ui/ServerErrorPage'
import { ROUTES } from '@/src/config/routeConstants'
import { SiteMode } from '@/src/enums/SiteMode'
import { useAuth } from '@/src/hooks/useAuth'
import { useDebugLog } from '@/src/hooks/useDebugLog'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { ValidRoutePath } from '@/src/types/router'
import { Loader } from '../ui/Loader'

const ONBOARDING_LOADING_TIMEOUT_MS = 10000

interface AuthorizedLayoutProps
  extends Omit<RootLayoutWrapperProps, 'children' | 'header' | 'sidebar'> {
  router: ReturnType<typeof useRouterState>
}

export const AuthorizedLayout = observer((props: AuthorizedLayoutProps) => {
  const { user: currentUser } = useAuth()
  const { info, warn } = useDebugLog()
  const stores = useStores()
  const siteMode = stores.rootStore.siteMode
  const { onboardingStore, rbacStore, organizationsStore } = stores
  const { t } = useTypedI18n()
  const routeMatches = useMatches()
  const lastRouteMatch = routeMatches[routeMatches.length - 1]
  const routeId = lastRouteMatch.routeId
  const [isOnboardingBootstrapTimedOut, setIsOnboardingBootstrapTimedOut] =
    useState(false)

  useEffect(() => {
    const shouldTrack =
      !onboardingStore.onboardingSteps && onboardingStore.isLoading

    if (!shouldTrack) {
      setIsOnboardingBootstrapTimedOut(false)
      return
    }

    const timer = window.setTimeout(() => {
      setIsOnboardingBootstrapTimedOut(true)
    }, ONBOARDING_LOADING_TIMEOUT_MS)

    return () => {
      window.clearTimeout(timer)
    }
  }, [onboardingStore.onboardingSteps, onboardingStore.isLoading])

  // Only show loading state for initial load when we have no onboarding steps data yet
  // Once we have onboarding steps, let the onboarding components handle their own loading states
  if (!onboardingStore.onboardingSteps && onboardingStore.isLoading) {
    // Show loading state while onboarding steps are being fetched for the first time
    return (
      <TempLoading
        testId={TestSelectors.webapp.RootLayoutSelectors.onboardingLoading}
      />
    )
  }

  if (!onboardingStore.onboardingSteps && onboardingStore.error) {
    return <ServerErrorPage error={new Error(onboardingStore.error)} />
  }

  if (isOnboardingBootstrapTimedOut) {
    return <ServerErrorPage error={new Error('Onboarding request timed out')} />
  }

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

  // Handle onboarding and reconnection mode routing guards

  const currentPath = props.router.location.pathname
  const onboardingRoute: ValidRoutePath = ROUTES.ONBOARDING
  const isOnboardingRoute = currentPath.startsWith(onboardingRoute)
  const datastoreConnectionRoute: ValidRoutePath = ROUTES.DATASTORE_CONNECTION
  const isDatastoreConnectionRoute = currentPath === datastoreConnectionRoute

  if (siteMode === SiteMode.RECONNECTION) {
    // In reconnection mode, only allow access to datastore connection route
    // First check if user has permission to access the datastore connection route
    if (!rbacStore.userCanAccessRoute(ROUTES.DATASTORE_CONNECTION)) {
      return (
        <RootLayoutWrapper {...props}>
          <div className="flex items-center justify-center h-full">
            <p className="text-center">
              {t('routes.config.datastoreConnection.reconnection.accessDenied')}
            </p>
          </div>
        </RootLayoutWrapper>
      )
    }

    if (!isDatastoreConnectionRoute) {
      // Log a warning that the user is trying to access a non-datastore-connection route
      warn(
        `Site is in reconnection mode, and the user is trying to access ${currentPath}, redirecting to datastore connection`,
        currentUser
      )
      window.location.href = datastoreConnectionRoute //navigate with tanstack causes issues with hooks / max depth exceeded
      // Show loading state while redirecting
      return (
        <TempLoading
          testId={
            TestSelectors.webapp.RootLayoutSelectors
              .redirectingToDatastoreConnection
          }
        />
      )
    }

    // Return onboarding-style layout for reconnection mode
    return (
      <RootLayoutWrapper
        header={<OnboardingNavigation />}
        sidebar={<OnboardingSidebar />}
        {...props}
      >
        <div
          id="main-content-outlet-wrapper"
          className="flex flex-col screen:overflow-auto flex-1 relative"
        >
          <Outlet />
        </div>
      </RootLayoutWrapper>
    )
  }

  if (siteMode === SiteMode.ONBOARDING) {
    // In onboarding mode, only allow access to onboarding routes
    //if the user cannot access the onboarding route, display a warning that an admin needs to complete the onboarding process
    if (!rbacStore.userCan(`viewRoute:${ROUTES.ONBOARDING}`)) {
      return (
        <RootLayoutWrapper {...props}>
          <div className="flex items-center justify-center h-full">
            <p className="text-center">
              {t('routes.onboarding.adminNeedsToCompleteOnboarding')}
            </p>
          </div>
        </RootLayoutWrapper>
      )
    }

    if (!isOnboardingRoute) {
      // Log a warning that the user is trying to access a non-onboarding route
      warn(
        `Site is in onboarding mode, and the current user has the ability to access onboarding but trying to access ${currentPath}, redirecting to onboarding`,
        currentUser
      )
      window.location.href = onboardingRoute //navigate with tanstack causes issues with hooks / max depth exceeded
      // Show loading state while redirecting
      return (
        <TempLoading
          testId={
            TestSelectors.webapp.RootLayoutSelectors.redirectingToOnboarding
          }
        />
      )
    }

    // Return onboarding layout
    return (
      <RootLayoutWrapper
        header={<OnboardingNavigation />}
        sidebar={<OnboardingSidebar />}
        {...props}
      >
        <div
          id="main-content-outlet-wrapper"
          className="flex flex-col screen:overflow-auto flex-1 relative"
        >
          <Outlet />
        </div>
      </RootLayoutWrapper>
    )
  }

  // Check if user has permission to access the current route
  if (!rbacStore.userCanAccessRoute(currentPath)) {
    warn(
      `User does not have permission to access ${currentPath} (routeId: ${routeId}), showing 404`,
      currentUser
    )
    return <PageNotFound />
  }

  // In normal mode, allow onboarding route access if the user has permission. The route component should display a confirmation screen
  if (isOnboardingRoute) {
    if (onboardingStore.error) {
      // Show error state if onboarding failed
      throw new Error(
        `Error loading onboarding steps: ${onboardingStore.error}`
      )
    }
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
