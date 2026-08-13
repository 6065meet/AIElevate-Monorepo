import { observer } from 'mobx-react-lite'
import { useEffect } from 'react'
import { ErrorBoundary } from 'react-error-boundary'
import { Outlet, useBlocker, useLocation, useNavigate } from 'react-router-dom'
import { LoaderContainer } from '@/src-onboarding/components/atoms/LoaderContainer'
import { OnboardingErrorFallback } from '@/src-onboarding/components/atoms/OnboardingErrorFallback'
import { OnboardingPage } from '@/src-onboarding/components/layout/OnboardingPage'
import { handleInitialLoad } from '@/src-onboarding/components/pages/root/handlers'
import { useStores } from '@/src-onboarding/hooks/useStores'
import type { OnboardingRoute } from '@/src-onboarding/routes/router'

/**
 * Root onboarding application layout.
 *
 * The top‑level LoaderContainer shows a spinner only while the initial data
 * fetches are still pending — it never reappears on subsequent navigations.
 */
export const App = observer(() => {
  const { rootStore } = useStores()
  const { datastoreStore, productSetupStore } = rootStore.stores
  const navigate = useNavigate()
  const location = useLocation()
  const blocker = useBlocker(datastoreStore.isBootstrapNavigationLocked)

  rootStore.setNavigateFn(navigate)
  // Assertion required: react-router types pathname as a plain string, but App
  // only renders inside routes registered from the OnboardingRoute enum, so the
  // pathname is one of those values by construction.
  rootStore.setCurrentRoute(location.pathname as OnboardingRoute)

  useEffect(() => {
    handleInitialLoad(rootStore)()
  }, [])

  useEffect(() => {
    if (blocker.state === 'blocked') {
      blocker.reset()
    }
  }, [blocker])

  return (
    <ErrorBoundary FallbackComponent={OnboardingErrorFallback}>
      <OnboardingPage title="Onboarding setup">
        <LoaderContainer
          name="App"
          onlyPending
          flags={[
            rootStore.stores.authStore.fetchUserProfileFlags,
            productSetupStore.fetchProductSetupAdminEmailFlags,
            productSetupStore.fetchIsSaasManagedFlags
          ]}
        >
          <Outlet />
        </LoaderContainer>
      </OnboardingPage>
    </ErrorBoundary>
  )
})
