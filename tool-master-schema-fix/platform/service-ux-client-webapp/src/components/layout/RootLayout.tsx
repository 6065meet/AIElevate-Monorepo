import { Outlet, useRouterState } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { useEffect, useState } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import { AuthorizedLayout } from '@/src/components/layout/AuthorizedLayout'
import { RootLayoutWrapper } from '@/src/components/layout/RootLayoutWrapper'
import { TempLoading } from '@/src/components/layout/TempLoading'
import LoginRoute from '@/src/components/routes/LoginRoute/LoginRoute'
import ServerErrorPage from '@/src/components/ui/ServerErrorPage'
import { useStores } from '@/src/hooks/useStores'
import { hideInitialLoader } from '@/src/libs/helpers/initialLoader'
import { requiresAuth } from '@/src/libs/helpers/requiresAuth'
import { useGetUserProfileQuery } from '@/src/queries/useGetUserProfileQuery'

const BOOTSTRAP_LOADING_TIMEOUT_MS = 10000

/**
 * Root layout wrapping the whole app.
 */
export default observer(function RootLayout() {
  const router = useRouterState()
  const pathname = router.location.pathname
  const isAuthRequiredRoute = requiresAuth(pathname)
  const stores = useStores()
  const user = stores.userStore?.user
  const userProfileQuery = useGetUserProfileQuery(
    {},
    {
      enabled: isAuthRequiredRoute
    }
  )
  const [isBootstrapTimedOut, setIsBootstrapTimedOut] = useState(false)

  useEffect(() => {
    hideInitialLoader()
  }, []) // Empty dependency array to run only once on mount

  useEffect(() => {
    if (
      !isAuthRequiredRoute ||
      !userProfileQuery.isPending ||
      userProfileQuery.fetchStatus === 'paused'
    ) {
      setIsBootstrapTimedOut(false)
      return
    }

    const timer = window.setTimeout(() => {
      setIsBootstrapTimedOut(true)
    }, BOOTSTRAP_LOADING_TIMEOUT_MS)

    return () => {
      window.clearTimeout(timer)
    }
  }, [
    isAuthRequiredRoute,
    userProfileQuery.fetchStatus,
    userProfileQuery.isPending
  ])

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

  const isLoginRoute = pathname.indexOf('/login') === 0

  // Public routes (e.g. /public/email-digest-report/:reportId) bypass auth and profile ping
  if (!isAuthRequiredRoute) {
    return (
      <RootLayoutWrapper>
        <Outlet />
      </RootLayoutWrapper>
    )
  }

  //if not authenticated, and authentication is required, return the Login component:
  if (isLoginRoute || (!user && isAuthRequiredRoute)) {
    // Don't wait for profile query to finish if we know we're in a logout state
    // Otherwise, wait for the user profile query to finish
    if (userProfileQuery.isPending && !autoLoginEnabled) {
      return (
        <RootLayoutWrapper>
          <TempLoading
            testId={TestSelectors.webapp.RootLayoutSelectors.userLoading1}
          />
        </RootLayoutWrapper>
      )
    }
    return (
      <RootLayoutWrapper forceRouteId={'/login'} forceTokens={{}}>
        <LoginRoute />
      </RootLayoutWrapper>
    )
  }

  // If we have confirmed user data from profile query, show the authorized layout
  if (userProfileQuery.data?.user) {
    return <AuthorizedLayout router={router} />
  }

  // Avoid indefinite loading loops when profile bootstrap fails or resolves without usable data.
  if (!userProfileQuery.isPending) {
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
