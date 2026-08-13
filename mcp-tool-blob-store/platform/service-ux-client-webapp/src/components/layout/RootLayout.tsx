import { QueryErrorResetBoundary } from '@tanstack/react-query'
import {
  Outlet,
  useMatches,
  useRouterState,
  useSearch
} from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { useEffect, useRef } from 'react'
import { ErrorBoundary } from 'react-error-boundary'
import { TestSelectors } from '@/library-common-resources/testing'
import { LoadingAnimation } from '@/service-design-system'
import { SiteMode } from '@/src/enums/SiteMode'
import { useAuth } from '@/src/hooks/useAuth'
import { useDebugLog } from '@/src/hooks/useDebugLog'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { isPrintRoute } from '@/src/libs/helpers/isPrintRoute'
import { requiresAuth } from '@/src/libs/helpers/requiresAuth'
import type { TranslationTokens } from '@/src/libs/i18n/types'
import { useGetUserProfileQuery } from '@/src/queries/useGetUserProfileQuery'
import { ROUTES } from '@/src/routes/config/routeConstants'
import type { ValidRoutePath } from '@/src/types/router'
import ThemeHead from '@/theme/ThemeHead'
import { useStores } from '../../hooks/useStores'
import MainNavigation from '../navigation/MainNavigation'
import MainSidebar from '../navigation/MainSidebar'
import OnboardingNavigation from '../navigation/OnboardingNavigation'
import OnboardingSidebar from '../navigation/OnboardingSidebar'
import { DesignSystemProvider } from '../providers/DesignSystemProvider'
import { ToastProvider } from '../providers/ToastProvider'
import LoginRoute from '../routes/LoginRoute/LoginRoute'
import DebugUI from '../ui/DebugUI'
import { ErrorPage } from '../ui/ErrorPage'
import PageNotFound from '../ui/PageNotFound'

interface RootLayoutWrapperProps {
  children: React.ReactNode
  forceRouteId?: string
  forceTokens?: TranslationTokens
  header?: React.ReactNode
  sidebar?: React.ReactNode
}
const RootLayoutWrapper = observer(
  ({
    children,
    forceRouteId,
    forceTokens,
    header,
    sidebar
  }: RootLayoutWrapperProps) => {
    const router = useRouterState()
    const { t } = useTypedI18n()
    const matches = useMatches()
    const mainRef = useRef<HTMLElement>(null)
    const { print } = useSearch({
      strict: false
    })
    // Scroll to top when route changes
    useEffect(() => {
      if (mainRef.current) {
        mainRef.current.scrollTo(0, 0)
      }
    }, [router.location.pathname])
    useEffect(() => {
      const reallyIsPrint = print || isPrintRoute(router.location.pathname)
      document.body.classList.toggle('print-mode', !!reallyIsPrint)
    }, [print, router.location.pathname])
    const hasSidebar = !!sidebar
    const hasHeader = !!header

    // Check for routes that should bypass the root layout
    // Find the last route match which represents the current page
    const lastMatch = matches[matches.length - 1]
    // Check if the current route should bypass the layout
    const shouldBypassLayout =
      print === true || isPrintRoute(router.location.pathname)
    return (
      <DesignSystemProvider>
        <QueryErrorResetBoundary>
          {({ reset }) =>
            shouldBypassLayout ? (
              <ErrorBoundary onReset={reset} FallbackComponent={ErrorPage}>
                {children}
              </ErrorBoundary>
            ) : (
              <>
                <ThemeHead
                  forceRouteId={forceRouteId}
                  forceTokens={forceTokens}
                />
                <ToastProvider />
                <div className="root-layout-content flex flex-1 screen:overflow-auto h-screen bg-[#F5F5F5] dark:bg-[#2E2E2E] print:bg-white">
                  {(hasSidebar || hasHeader) && (
                    <a
                      href="#main-content"
                      className="sr-only focus:not-sr-only focus:fixed focus:z-50 focus:top-4 focus:left-4 focus:p-4 focus:bg-white focus:dark:bg-neutral-800 focus:rounded focus:shadow-lg"
                    >
                      {t('common.skipToContent')}
                    </a>
                  )}
                  <div className="root-layout-content flex flex-1 screen:overflow-auto h-screen">
                    {sidebar}
                    <div className="flex flex-col flex-1 h-full">
                      {header}
                      <main
                        id="main-content"
                        ref={mainRef}
                        className="flex-1 h-full screen:overflow-auto flex flex-col"
                      >
                        <ErrorBoundary
                          onReset={reset}
                          FallbackComponent={ErrorPage}
                        >
                          {children}
                          <DebugUI />
                        </ErrorBoundary>
                      </main>
                    </div>
                  </div>
                </div>
              </>
            )
          }
        </QueryErrorResetBoundary>
      </DesignSystemProvider>
    )
  }
)
interface AuthorizedLayoutProps
  extends Omit<RootLayoutWrapperProps, 'children' | 'header' | 'sidebar'> {
  router: ReturnType<typeof useRouterState>
}
const TempLoading = ({ testId }: { testId: string }) => (
  <div className="flex items-center justify-center h-full" data-testid={testId}>
    <LoadingAnimation block="screen" />
  </div>
)
const AuthorizedLayout = observer((props: AuthorizedLayoutProps) => {
  const { user: currentUser } = useAuth()
  const { info, warn } = useDebugLog()
  const stores = useStores()
  const siteMode = stores.rootStore.siteMode
  const { onboardingStore, userStore } = stores
  const { t } = useTypedI18n()
  const routeMatches = useMatches()
  const lastRouteMatch = routeMatches[routeMatches.length - 1]
  const routeId = lastRouteMatch.routeId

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
    if (!userStore.currentUserCanAccessRoute(ROUTES.DATASTORE_CONNECTION)) {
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
    if (!userStore.currentUserCan(`viewRoute:${ROUTES.ONBOARDING}`)) {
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
  if (!userStore.currentUserCanAccessRouteId(routeId)) {
    warn(
      `User does not have permission to access ${routeId}, showing 404`,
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
  )
})
/**
 * Root layout wrapping the whole app.
 */
export default observer(function RootLayout() {
  const router = useRouterState()
  const stores = useStores()
  const user = stores.userStore?.user
  const userProfileQuery = useGetUserProfileQuery({})

  const autoLoginEnabled =
    !stores.userStore.isLoggingOut && !localStorage.getItem('disableAutoLogin')
  if (stores.userStore.isLoggingOut) {
    return (
      <RootLayoutWrapper>
        <TempLoading
          testId={TestSelectors.webapp.RootLayoutSelectors.userLoggingOut}
        />
      </RootLayoutWrapper>
    )
  }

  const isLoginRoute = router.location.pathname.indexOf(ROUTES.LOGIN) === 0
  //if not authenticated, and authentication is required, return the Login component:
  if (isLoginRoute || (!user && requiresAuth(router.location.pathname))) {
    // Don't wait for profile query to finish if we know we're in a logout state
    // Otherwise, wait for the user profile query to finish
    if (userProfileQuery.isLoading && !autoLoginEnabled) {
      return (
        <RootLayoutWrapper>
          <TempLoading
            testId={TestSelectors.webapp.RootLayoutSelectors.userLoading1}
          />
        </RootLayoutWrapper>
      )
    }
    return (
      <RootLayoutWrapper forceRouteId={ROUTES.LOGIN} forceTokens={{}}>
        <LoginRoute />
      </RootLayoutWrapper>
    )
  }

  // Check for close route (currently used for Microsoft Entra ID grant access return route)
  if (router.location.pathname === ROUTES.CLOSE) {
    return (
      <RootLayoutWrapper>
        <Outlet />
      </RootLayoutWrapper>
    )
  }
  // If we have confirmed user data from profile query, show the authorized layout
  if (userProfileQuery.data?.user) {
    return <AuthorizedLayout router={router} />
  }

  // If we reach here, it means we're still loading user data or not authenticated

  // Otherwise show loading state
  return (
    <TempLoading
      testId={TestSelectors.webapp.RootLayoutSelectors.userLoading2}
    />
  )
})
