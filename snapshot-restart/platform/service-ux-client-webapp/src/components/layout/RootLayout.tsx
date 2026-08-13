import { Outlet, useRouterState } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { useEffect } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import { AuthorizedLayout } from '@/src/components/layout/AuthorizedLayout'
import { RootLayoutWrapper } from '@/src/components/layout/RootLayoutWrapper'
import { TempLoading } from '@/src/components/layout/TempLoading'
import LoginRoute from '@/src/components/routes/LoginRoute/LoginRoute'
import { ROUTES } from '@/src/config/routeConstants'
import { useStores } from '@/src/hooks/useStores'
import { matchesRoute, requiresAuth } from '@/src/libs/helpers/requiresAuth'
import { useGetUserProfileQuery } from '@/src/queries/useGetUserProfileQuery'

/**
 * Root layout wrapping the whole app.
 */
export default observer(function RootLayout() {
  const router = useRouterState()
  const stores = useStores()
  const user = stores.userStore?.user
  const userProfileQuery = useGetUserProfileQuery({})

  useEffect(() => {
    // Remove the initial loader once the RootLayout is mounted
    document.getElementById('initial-loader')?.remove()
  }, []) // Empty dependency array to run only once on mount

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
  const isEmailDigestReportRoute = matchesRoute(
    router.location.pathname,
    ROUTES.EMAIL_DIGEST_REPORT
  )

  // Email digest reports are standalone pages (no auth wrapper)
  if (isEmailDigestReportRoute) {
    return (
      <RootLayoutWrapper>
        <Outlet />
      </RootLayoutWrapper>
    )
  }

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
