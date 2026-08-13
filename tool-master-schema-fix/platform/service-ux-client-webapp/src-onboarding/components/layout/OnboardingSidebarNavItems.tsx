import { KeyRound, ServerCog, SquarePlay } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  OnboardingSidebarItem,
  OnboardingSidebarNav
} from '@/src-onboarding/components/atoms/OnboardingShell'
import { useStores } from '@/src-onboarding/hooks/useStores'
import { getRoute } from '@/src-onboarding/routes/router'
import { LoaderContainer } from '../atoms/LoaderContainer'

/**
 * Sidebar navigation items for the onboarding flow.
 * Only this component observes `productSetupStore.isSaasManaged` — the parent
 * layout shell stays free of MobX subscriptions.
 *
 * The SaaS check is gated at the App level so this component never renders
 * before `isSaasManaged` is resolved.
 */
export const OnboardingSidebarNavItems = observer(() => {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { authStore, datastoreStore, productSetupStore } = useStores()

  const isAuthenticated = authStore.isAuthenticated
  const isNavigationLocked = datastoreStore.isBootstrapNavigationLocked

  return (
    <LoaderContainer
      name="OnboardingSidebarNavItems"
      flags={[productSetupStore.fetchIsSaasManagedFlags]}
    >
      <OnboardingSidebarNav>
        <OnboardingSidebarItem
          icon={<KeyRound className="h-4 w-4" />}
          label="Authenticate"
          isActive={/login/.test(pathname)}
          isDisabled={isNavigationLocked}
          onClick={() => navigate(getRoute('/login'))}
        />

        {!productSetupStore.isSaasManaged && (
          <OnboardingSidebarItem
            icon={<ServerCog className="h-4 w-4" />}
            label="Configure ElasticSearch"
            isActive={/configure/.test(pathname)}
            isDisabled={isNavigationLocked || !isAuthenticated}
            onClick={() => navigate(getRoute('/configure-elastic-search'))}
          />
        )}

        <OnboardingSidebarItem
          icon={<SquarePlay className="h-4 w-4" />}
          label="Initialization"
          isActive={/initialization/.test(pathname)}
          isDisabled={isNavigationLocked || !isAuthenticated}
          onClick={() => navigate(getRoute('/initialization'))}
        />
      </OnboardingSidebarNav>
    </LoaderContainer>
  )
})
