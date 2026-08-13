import { Outlet, useRouterState } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { useEffect, useState } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import { AuthorizedLayout } from '@/src/components/layout/AuthorizedLayout'
import { RootLayoutWrapper } from '@/src/components/layout/RootLayoutWrapper'
import { TempLoading } from '@/src/components/layout/TempLoading'
import LoginRoute from '@/src/components/routes/LoginRoute/LoginRoute'
import ServerErrorPage from '@/src/components/ui/ServerErrorPage'
import { ROUTES } from '@/src/config/routeConstants'
import { useStores } from '@/src/hooks/useStores'
import { requiresAuth } from '@/src/libs/helpers/requiresAuth'
import { useGetUserProfileQuery } from '@/src/queries/useGetUserProfileQuery'

const BOOTSTRAP_LOADING_TIMEOUT_MS = 10000

/**
 * Root layout wrapping the whole app.
 */
export default observer(function RootLayout() {
  const router = useRouterState()
  const stores = useStores()
  const user = stores.userStore?.user
  const userProfileQuery = useGetUserProfileQuery({})
  const [isBootstrapTimedOut, setIsBootstrapTimedOut] = useState(false)

  useEffect(() => {
    // Remove the initial loader once the RootLayout is mounted
    document.getElementById('initial-loader')?.remove()
  }, []) // Empty dependency array to run only once on mount

  useEffect(() => {
    if (!userProfileQuery.isLoading) {
      setIsBootstrapTimedOut(false)
      return
    }

    const timer = window.setTimeout(() => {
      setIsBootstrapTimedOut(true)
    }, BOOTSTRAP_LOADING_TIMEOUT_MS)

    return () => {
      window.clearTimeout(timer)
    }
  }, [userProfileQuery.isLoading])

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

  if (isBootstrapTimedOut) {
    return (
      <ServerErrorPage error={new Error('User profile request timed out')} />
    )
  }

  const isLoginRoute = router.location.pathname.indexOf(ROUTES.LOGIN) === 0

  // Public routes (e.g. email digest report) bypass auth and the full layout wrapper
  if (!requiresAuth(router.location.pathname)) {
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

  // Avoid indefinite loading loops when profile bootstrap fails or resolves without usable data.
  if (!userProfileQuery.isLoading) {
    return (
      <ServerErrorPage
        error={
          userProfileQuery.error instanceof Error
            ? userProfileQuery.error
            : new Error('Failed to initialize user profile')
        }
      />
    )
  }

  // If we reach here, it means we're still loading user data or not authenticated

  // Otherwise show loading state
  return (
    <TempLoading
      testId={TestSelectors.webapp.RootLayoutSelectors.userLoading2}
    />
  )
})
